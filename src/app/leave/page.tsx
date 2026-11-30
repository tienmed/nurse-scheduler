import { redirect } from "next/navigation";

interface LeavePageProps {
  searchParams: Promise<Record<string, string | undefined>>;
}

export default async function LeavePage({ searchParams }: LeavePageProps) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const queryString = query.toString();
  redirect(`/dang-ky-phep${queryString ? `?${queryString}` : ""}`);
}
