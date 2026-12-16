export default function Loading() {
  return (
    <div className="cards" role="status" aria-label="Loading products">
      {[1, 2, 3, 4].map((i) => (
        <div className="skeleton" key={i} />
      ))}
    </div>
  );
}
