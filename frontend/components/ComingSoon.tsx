import { Construction } from "lucide-react";
import Link from "next/link";

export default function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="w-20 h-20 rounded-3xl bg-tile-violet flex items-center justify-center mb-6">
        <Construction size={32} className="text-primary" />
      </div>
      <h1 className="heading text-2xl font-bold text-text mb-2">{title}</h1>
      <p className="text-text-muted text-sm max-w-md mb-6">{description}</p>
      <Link href="/" className="btn-secondary">Back to Overview</Link>
    </div>
  );
}
