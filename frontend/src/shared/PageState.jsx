export default function PageState({ status, error, onRetry }) {
  if (status === 'idle' || status === 'loading') return <div className="txn-result-count">Loading&hellip;</div>;
  if (status === 'failed') {
    return (
      <div className="card static" role="alert">
        <p>{error}</p>
        <button type="button" className="btn btn-ghost" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }
  return null;
}
