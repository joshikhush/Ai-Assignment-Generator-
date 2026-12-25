import { Construction } from "lucide-react";
import Link from "next/link";

export default function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="w-16 h-16 rounded-2xl bg-primary-light flex items-center justify-center mb-5">
        <Construction size={28} className="text-primary" />
      </div>
      <h1 className="text-xl font-semibold text-text mb-2">{title}</h1>
      <p className="text-text-secondary text-sm max-w-md mb-6">{description}</p>
      <Link href="/" className="btn-secondary">Back to Overview</Link>
    </div>
  );
}
