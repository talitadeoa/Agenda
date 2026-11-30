import { redirect } from "react-router";

// Redirect to today's date (clientLoader for SPA mode)
export function clientLoader() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return redirect(`/${year}-${month}-${day}`);
}

export default function Home() {
  return null;
}
