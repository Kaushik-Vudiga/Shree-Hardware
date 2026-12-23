import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  Query,
  Req,
  ForbiddenException,
  ConflictException,
  Module,
} from '@nestjs/common';
import { id, draftQuery, proposalSchemas, proposalInput, proposalReview } from '@shree/contracts';
import { Database, type Tx } from '../database.js';
import { member, audit, type Context } from '../common.js';
import { slice } from './order-history.js';

// Proposals are an append-only staff record. Nothing here updates active tables.
async function latest(tx: Tx, topic: string, code: string) {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${topic + ':' + code},7))`;
  return tx.configurationDraft.findFirst({
    where: { topic, code },
    orderBy: { version: 'desc' },
    select: { id: true, version: true },
  });
}
@Controller('admin/configuration')
class Configuration {
  constructor(private db: Database) {}
  @Get() history(@Req() req: Context, @Query() raw: unknown) {
    const actor = member(req);
    if (!actor.permissions.some((p) => ['configuration.draft', 'configuration.review'].includes(p)))
      throw new ForbiddenException();
    const { topic, code, page } = draftQuery.parse(raw);
    return this.db.$transaction(async (tx) => {
      const rows = await tx.configurationDraft.findMany({
        where: { topic, code },
        skip: 20 * (page - 1),
        take: 21,
        orderBy: code ? [{ version: 'desc' }] : [{ createdAt: 'desc' }, { id: 'desc' }],
        include: { review: { select: { decision: true, note: true, createdAt: true } } },
      });
      if (rows.length)
        await audit(tx, actor.id, 'configuration.view', 'ConfigurationDraft', rows[0].id);
      return slice(rows.map(({ authorId, ...row }) => ({ ...row, mine: authorId === actor.id })));
    });
  }
  @Post('preview') preview(@Req() req: Context, @Body() body: unknown) {
    member(req, 'configuration.draft');
    return proposalInput.parse(body);
  }
  @Post('drafts') draft(@Req() req: Context, @Body() body: unknown) {
    const actor = member(req, 'configuration.draft');
    const {
      topic,
      code,
      body: content,
      baseVersion,
      validFrom,
      validUntil,
    } = proposalInput.parse(body);
    return this.db.$transaction(async (tx) => {
      const prior = await latest(tx, topic, code);
      if ((prior?.version ?? 0) !== baseVersion)
        throw new ConflictException('A newer version exists. Reopen the draft history.');
      const row = await tx.configurationDraft.create({
        data: {
          topic,
          code,
          authorId: actor.id,
          version: baseVersion + 1,
          body: content,
          validFrom: new Date(validFrom),
          validUntil: validUntil ? new Date(validUntil) : null,
        },
        select: { id: true, version: true },
      });
      await audit(tx, actor.id, 'configuration.draft', 'ConfigurationDraft', row.id);
      return row;
    });
  }
  @Post(':id/review') review(@Req() req: Context, @Param('id') raw: string, @Body() body: unknown) {
    const actor = member(req, 'configuration.review');
    const key = id.parse(raw);
    const input = proposalReview.parse(body);
    return this.db.$transaction(async (tx) => {
      const row = await tx.configurationDraft.findUniqueOrThrow({
        where: { id: key },
        select: {
          topic: true,
          code: true,
          authorId: true,
          body: true,
          validFrom: true,
          validUntil: true,
        },
      });
      if (row.authorId === actor.id)
        throw new ForbiddenException('Another staff member must review this version.');
      if ((await latest(tx, row.topic, row.code))?.id !== key)
        throw new ConflictException('Review the latest version.');
      if (row.topic === 'DELIVERY' && input.decision === 'ENDORSED') {
        // Drafts may compete. Only the last endorsed version of each other
        // code counts. An unreviewed revision cannot remove an older conflict.
        const pin = proposalSchemas.DELIVERY.parse(row.body).pin;
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${pin}::text,8))`;
        const collisions = await tx.$queryRaw<{ id: string }[]>`
          WITH endorsed AS (
            SELECT DISTINCT ON(d.code) d.* FROM configuration_drafts d
            JOIN configuration_reviews r ON r.draft_id=d.id
            WHERE d.topic='DELIVERY' AND d.code<>${row.code} AND r.decision='ENDORSED'
            ORDER BY d.code,d.version DESC
          )
          SELECT id FROM endorsed WHERE body->>'pin'=${pin}
          AND daterange(valid_from,valid_until,'[)') && daterange(${row.validFrom}::date,${row.validUntil}::date,'[)')
          LIMIT 1`;
        if (collisions.length)
          throw new ConflictException(
            'An endorsed proposal already covers this PIN and date range.',
          );
      }
      const result = await tx.configurationReview.create({
        data: { draftId: key, authorId: row.authorId, reviewerId: actor.id, ...input },
        select: { decision: true },
      });
      await audit(tx, actor.id, 'configuration.' + result.decision, 'ConfigurationDraft', key);
      return result;
    });
  }
}
@Module({ controllers: [Configuration] })
export class ConfigurationModule {}
