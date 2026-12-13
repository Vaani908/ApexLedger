import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="page-error">
      <h2>404 - Page not found</h2>
      <p>This page does not exist.</p>
      <Link to="/">Go to the home page</Link>
    </div>
  );
}
