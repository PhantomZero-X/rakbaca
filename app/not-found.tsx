import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty-state">
      <h1 className="page-title">That page fell off the shelf</h1>
      <p className="muted">The link is broken or the title moved. Your books are fine.</p>
      <div className="btn-row">
        <Link className="btn btn-primary" href="/">Home</Link>
        <Link className="btn btn-ghost" href="/discover">Discover</Link>
        <Link className="btn btn-ghost" href="/catalog">Free classics</Link>
      </div>
    </div>
  );
}
