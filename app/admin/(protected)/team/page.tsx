import { prisma } from "@/lib/db";
import { verifySession } from "@/lib/dal";
import { deleteAdmin, resetAdminTwoFactor } from "@/app/admin/actions";
import { CreateAdminForm } from "@/components/admin/CreateAdminForm";
import { ConfirmSubmitButton } from "@/components/admin/ConfirmSubmitButton";

export default async function TeamPage() {
  const [session, admins] = await Promise.all([
    verifySession(),
    prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, email: true, createdAt: true, totpEnabledAt: true } }),
  ]);

  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-neutral-900">Team</h1>

      <div className="mb-8 overflow-hidden rounded-2xl border border-black/10 bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-black/10 text-xs uppercase tracking-wide text-neutral-500">
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Two-factor</th>
              <th className="px-4 py-3 font-medium">Added</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {admins.map((admin) => {
              const isSelf = admin.id === session.adminId;
              const isLastAdmin = admins.length <= 1;
              return (
                <tr key={admin.id} className="border-b border-black/5 last:border-0">
                  <td className="px-4 py-3 text-neutral-800">
                    {admin.email}
                    {isSelf && <span className="ml-2 text-xs text-neutral-400">(you)</span>}
                  </td>
                  <td className="px-4 py-3">
                    {admin.totpEnabledAt ? (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">On</span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Off</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-neutral-500">
                    {admin.createdAt.toLocaleDateString("en-US", { timeZone: "America/Dominica" })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-3">
                    {!isSelf && admin.totpEnabledAt && (
                      <form
                        action={async () => {
                          "use server";
                          await resetAdminTwoFactor(admin.id);
                        }}
                      >
                        <ConfirmSubmitButton
                          message={`Reset two-factor for ${admin.email}? They'll be signed out and can sign in with just their password until they set it up again.`}
                          className="text-xs text-neutral-600 hover:underline"
                        >
                          Reset 2FA
                        </ConfirmSubmitButton>
                      </form>
                    )}
                    {!isSelf && !isLastAdmin && (
                      <form
                        action={async () => {
                          "use server";
                          await deleteAdmin(admin.id);
                        }}
                      >
                        <ConfirmSubmitButton
                          message={`Remove admin access for ${admin.email}?`}
                          className="text-xs text-red-600 hover:underline"
                        >
                          Remove
                        </ConfirmSubmitButton>
                      </form>
                    )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl border border-black/10 bg-white p-6">
        <h2 className="mb-1 text-sm font-medium text-neutral-700">Add an admin</h2>
        <p className="mb-4 text-xs text-neutral-500">
          They&apos;ll be able to sign in at /admin/login with this email and password right away.
        </p>
        <CreateAdminForm />
      </div>
    </div>
  );
}
