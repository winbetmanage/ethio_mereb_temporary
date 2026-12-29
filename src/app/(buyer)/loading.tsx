/** Shown at once while a customer page loads. */
export default function BuyerLoading() {
  return (
    <div className="animate-pulse space-y-5" role="status">
      <span className="sr-only">Loading</span>
      <div className="h-9 w-48 rounded-xl bg-line" />
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-32 rounded-2xl border border-line bg-white" />
      ))}
    </div>
  );
}
