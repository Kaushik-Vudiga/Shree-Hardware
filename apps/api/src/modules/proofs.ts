import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Injectable,
  Module,
  Param,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { id } from '@shree/contracts';
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import sharp from 'sharp';
import type { Response } from 'express';
import { audit, member, type Context } from '../common.js';
import { Database } from '../database.js';
import { Policies } from '../policies.js';

const input = z.strictObject({ content: z.base64().min(16).max(87384), consent: z.literal(true) });
const magic = Buffer.from('89504e470d0a1a0a', 'hex');
async function normalize(raw: Buffer, maxBytes: number) {
  if (raw.length > maxBytes || !raw.subarray(0, 8).equals(magic)) throw new BadRequestException();
  try {
    const image = sharp(raw, { limitInputPixels: 2000000, failOn: 'warning' });
    const info = await image.metadata();
    if (info.format !== 'png' || (info.pages ?? 1) !== 1 || info.width > 4000 || info.height > 4000)
      throw Error();
    const data = await image.png().toBuffer();
    if (data.length > 524288) throw Error();
    return data;
  } catch {
    throw new BadRequestException();
  }
}
@Injectable()
class Proofs {
  constructor(
    private db: Database,
    private policies: Policies,
  ) {}
  private key() {
    const key = this.policies.proofKey;
    if (key?.length !== 32) throw new ServiceUnavailableException('Document storage is disabled.');
    return key;
  }
  async upload(userId: string, applicationId: string, body: unknown) {
    const key = this.key();
    const { content } = input.parse(body);
    const where = { id: applicationId, userId, status: 'SUBMITTED' as const };
    await this.db.wholesaleApplication.findUniqueOrThrow({ where, select: { id: true } });
    const limit = this.policies.proofMaxBytes;
    if (!limit || !Number.isInteger(limit) || limit < 1 || limit > 65536)
      throw new ServiceUnavailableException('Document size policy unavailable.');
    const data = await normalize(Buffer.from(content, 'base64'), limit);
    const doc = randomUUID(),
      iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from([doc, applicationId, userId, 'BUSINESS_REGISTRATION'].join('/')));
    const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
    const sealedContent = Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM wholesale_applications WHERE id=${applicationId}::uuid FOR UPDATE`;
      await tx.wholesaleApplication.findUniqueOrThrow({ where, select: { id: true } });
      await tx.wholesaleDocument.create({
        data: {
          id: doc,
          applicationId,
          documentType: 'BUSINESS_REGISTRATION',
          storageKey: randomUUID(),
          originalName: 'registration.png',
          mimeType: 'image/png',
          fileSizeBytes: data.length,
          sealedContent,
        },
        select: { id: true },
      });
      await audit(tx, userId, 'proof.upload', 'WholesaleDocument', doc);
      return { id: doc };
    });
  }
  async review(actor: string, doc: string) {
    const key = this.key();
    return this.db.$transaction(async (tx) => {
      const row = await tx.wholesaleDocument.findFirstOrThrow({
        where: { id: doc, application: { status: 'SUBMITTED', userId: { not: actor } } },
        include: { application: { select: { userId: true } } },
      });
      await tx.$queryRaw`SELECT id FROM wholesale_applications WHERE id=${row.applicationId}::uuid FOR UPDATE`;
      await tx.wholesaleApplication.findUniqueOrThrow({
        where: { id: row.applicationId, status: 'SUBMITTED', userId: row.application.userId },
      });
      if (!row.sealedContent) throw new ConflictException('Proof unavailable.');
      const bytes = Buffer.from(row.sealedContent);
      let data: Buffer;
      try {
        const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
        decipher.setAAD(
          Buffer.from([doc, row.applicationId, row.application.userId, row.documentType].join('/')),
        );
        decipher.setAuthTag(bytes.subarray(12, 28));
        data = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
      } catch {
        throw new ConflictException('Proof integrity check failed.');
      }
      await audit(tx, actor, 'proof.review', 'WholesaleDocument', doc);
      return data;
    });
  }
}
@Controller()
@Throttle({ default: { limit: 15, ttl: 60000 } })
class ProofController {
  constructor(private proofs: Proofs) {}
  @Post('wholesale/:id/proof') upload(
    @Req() r: Context,
    @Param('id') key: string,
    @Body() body: unknown,
  ) {
    return this.proofs.upload(member(r).id, id.parse(key), body);
  }
  @Post('admin/proofs/:id') async review(
    @Req() r: Context,
    @Param('id') key: string,
    @Res() res: Response,
  ) {
    const data = await this.proofs.review(
      member(r, 'wholesale.read', 'wholesale.approve').id,
      id.parse(key),
    );
    res
      .status(200)
      .set('Content-Disposition', 'attachment; filename="registration.png"')
      .set('Content-Security-Policy', "default-src 'none'; sandbox")
      .type('image/png')
      .send(data);
  }
}
@Module({ providers: [Proofs], controllers: [ProofController] })
export class ProofModule {}
