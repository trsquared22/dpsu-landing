import Link from "next/link";

import { prisma } from "@/lib/db";
import { verifySession } from "@/lib/dal";
import { AUDIT_ACTION_LABEL, type AuditAction } from "@/lib/audit";

const PAGE_SIZE = 100;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await verifySession();
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1);

  const [entries, total] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.auditLog.count(),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-neutral-900">Activity</h1>
      <p className="mb-6 text-sm text-neutral-500">Every change made in the admin area, newest first.</p>

      {entries.length === 0 ? (
        <p className="text-sm text-neutral-500">No activity recorded yet.</p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-black/10 bg-white">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-black/10 text-xs uppercase tracking-wide text-neutral-500">
                <th className="px-4 py-3 font-medium">When</th>
                <th className="px-4 py-3 font-medium">Admin</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const linksToApplication =
                  entry.targetId && entry.action.startsWith("application.") && entry.action !== "application.delete";
                return (
                  <tr key={entry.id} className="border-b border-black/5 last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 text-neutral-500">
                      {entry.createdAt.toLocaleString("en-US", { timeZone: "America/Dominica" })}
                    </td>
                    <td className="px-4 py-3 text-neutral-700">{entry.adminEmail}</td>
                    <td className="px-4 py-3 text-neutral-800">
                      {AUDIT_ACTION_LABEL[entry.action as AuditAction] ?? entry.action}
                    </td>
                    <td className="px-4 py-3 text-neutral-600">
                      {linksToApplication ? (
                        <Link href={`/admin/applications/${entry.targetId}`} className="text-forest hover:underline">
                          {entry.details ?? "View"}
                        </Link>
                      ) : (
                        (entry.details ?? "—")
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-neutral-600">
          {page > 1 ? (
            <Link href={`/admin/activity?page=${page - 1}`} className="text-forest hover:underline">
              &larr; Newer
            </Link>
          ) : (
            <span />
          )}
          <span>
            Page {page} of {pageCount}
          </span>
          {page < pageCount ? (
            <Link href={`/admin/activity?page=${page + 1}`} className="text-forest hover:underline">
              Older &rarr;
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}
