"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  inviteEmployee,
  updateEmployee,
  deactivateEmployee,
  reactivateEmployee,
  resendInvite,
  toggleAdminRole,
  setEmployeePassword,
} from "./actions";
import type { Employee } from "./page";

const STATUS_LABELS: Record<string, string> = {
  fulltime: "Full-time",
  parttime: "Part-time",
  contractor: "Contractor",
  intern: "Intern",
  leave: "On leave",
  former: "Former",
};

const STATUS_PILL: Record<string, string> = {
  fulltime: "bg-good text-paper",
  parttime: "bg-lavender",
  contractor: "bg-bubblegum",
  intern: "bg-goldrush",
  leave: "bg-cream",
  former: "bg-line text-ink-soft",
};

export default function TeamList({
  employees,
  currentUserId,
}: {
  employees: Employee[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("active");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pwEmployee, setPwEmployee] = useState<Employee | null>(null);
  const [pwResult, setPwResult] = useState<{ email: string; password: string } | null>(null);
  // True when the reveal modal is showing a just-created account's starting
  // password (invite flow) rather than a password set on an existing one.
  const [justInvited, setJustInvited] = useState(false);
  const [pwCustom, setPwCustom] = useState("");

  const filtered = employees.filter((e) => {
    if (filter === "active" && !e.is_active) return false;
    if (filter === "inactive" && e.is_active) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        e.name.toLowerCase().includes(q) ||
        e.email?.toLowerCase().includes(q) ||
        e.company_client?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  function handleInvite(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await inviteEmployee(formData);
      if ("error" in res) setError(res.error);
      else {
        // Account created directly (no email). Surface the starting
        // password through the same reveal modal used by Set password,
        // so the admin can copy it and hand it over.
        const email = String(formData.get("email") || "");
        const name = String(formData.get("name") || "");
        setInviting(false);
        setJustInvited(true);
        setPwEmployee({
          id: res.userId,
          name,
          email,
          photo_url: null,
          role: "employee",
          company_client: null,
          employment_status: null,
          phone: null,
          birthday: null,
          member_since: null,
          is_active: true,
          created_at: new Date().toISOString(),
        });
        setPwResult({ email, password: res.password });
        router.refresh();
      }
    });
  }

  function handleUpdate(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await updateEmployee(formData);
      if ("error" in res) setError(res.error);
      else {
        showToast("✓ Profile updated");
        setEditing(null);
        router.refresh();
      }
    });
  }

  function handleDeactivate(emp: Employee) {
    if (!confirm(`Deactivate ${emp.name}? They won't be able to log in but all their data is kept.`)) return;
    startTransition(async () => {
      const res = await deactivateEmployee(emp.id);
      if ("error" in res) setError(res.error);
      else {
        showToast("Deactivated");
        router.refresh();
      }
    });
  }

  function handleReactivate(emp: Employee) {
    startTransition(async () => {
      const res = await reactivateEmployee(emp.id);
      if ("error" in res) setError(res.error);
      else {
        showToast("Reactivated");
        router.refresh();
      }
    });
  }

  function handleResend(emp: Employee) {
    if (!emp.email) {
      setError("No email on file");
      return;
    }
    startTransition(async () => {
      const res = await resendInvite(emp.email!);
      if ("error" in res) setError(res.error);
      else if (res.method === "invite") {
        showToast("✓ Invite sent");
      } else {
        showToast("✓ Password reset link sent");
      }
    });
  }

  function handleToggleAdmin(emp: Employee) {
    const becomingAdmin = emp.role !== "admin";
    const verb = becomingAdmin ? "Grant" : "Remove";
    const consequence = becomingAdmin
      ? `\n\n${emp.name} will be able to:\n• Invite/edit/deactivate employees\n• Award and revoke points\n• Approve redemptions and claims\n• Edit sparks, bingo, missions, and the catalog\n• See all team data including this page`
      : `\n\n${emp.name} will lose all admin access immediately and only see the employee view.`;
    if (!confirm(`${verb} admin access for ${emp.name}?${consequence}`)) return;
    setError(null);
    startTransition(async () => {
      const res = await toggleAdminRole(emp.id);
      if ("error" in res) setError(res.error);
      else {
        showToast(res.newRole === "admin" ? `✓ ${emp.name} is now admin` : `✓ ${emp.name} is now employee`);
        router.refresh();
      }
    });
  }

  function openPasswordModal(emp: Employee) {
    setError(null);
    setPwResult(null);
    setPwCustom("");
    setJustInvited(false);
    setPwEmployee(emp);
  }

  function handleSetPassword(useCustom: boolean) {
    if (!pwEmployee) return;
    setError(null);
    startTransition(async () => {
      const res = await setEmployeePassword(pwEmployee.id, useCustom ? pwCustom : undefined);
      if ("error" in res) setError(res.error);
      else setPwResult({ email: res.email, password: res.password });
    });
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="mb-5 flex items-center gap-2 flex-wrap">
        <div className="flex gap-1">
          {(["active", "all", "inactive"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-bold rounded-full border-[1.5px] border-graphite transition-colors ${
                filter === f ? "bg-graphite text-paper" : "bg-paper hover:bg-cream"
              }`}
            >
              {f === "active" ? "Active" : f === "inactive" ? "Inactive" : "All"}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, or company…"
          className="input flex-1 max-w-xs text-sm"
        />
        <span className="text-xs text-ink-soft ml-auto">
          {filtered.length} {filtered.length === 1 ? "person" : "people"}
        </span>
        <button onClick={() => setInviting(true)} className="btn text-sm">
          + Invite
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-error/10 border-[1.5px] border-error text-error text-sm rounded-lg">
          {error}
        </div>
      )}

      {toast && (
        <div className="fixed top-4 right-4 z-[200] bg-graphite text-paper px-4 py-2 rounded-y2k shadow-lav-3 font-bold text-sm">
          {toast}
        </div>
      )}

      {/* Set-password modal */}
      {pwEmployee && (
        <div
          className="fixed inset-0 bg-graphite/60 flex items-center justify-center z-[150] p-5"
          onClick={() => !pending && setPwEmployee(null)}
        >
          <div
            className="bg-paper rounded-y2k max-w-md w-full border-[1.5px] border-graphite overflow-hidden shadow-y2k-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-4 pb-3 border-b-[1.5px] border-graphite bg-cream">
              <h3 className="font-serif text-lg font-semibold">
                {justInvited ? `Account created — ${pwEmployee.name}` : `Set password — ${pwEmployee.name}`}
              </h3>
            </div>

            <div className="px-5 py-4 space-y-4">
              {!pwResult ? (
                <>
                  <p className="text-sm text-ink-soft">
                    Set a password for <strong>{pwEmployee.email}</strong>. Hand it to them and
                    they can sign in right away — no email needed. They can change it later from
                    their profile.
                  </p>

                  <div>
                    <label className="label" htmlFor="pw-custom">Custom password (optional)</label>
                    <input
                      id="pw-custom"
                      type="text"
                      value={pwCustom}
                      onChange={(e) => setPwCustom(e.target.value)}
                      className="input"
                      placeholder="Leave blank to auto-generate"
                      minLength={6}
                    />
                    <p className="text-[11px] text-ink-soft mt-1">
                      At least 6 characters. Or leave blank and we&apos;ll generate a memorable one.
                    </p>
                  </div>

                  {error && (
                    <div className="p-2 bg-error/10 border-[1.5px] border-error text-error text-sm rounded font-medium">
                      ⚠️ {error}
                    </div>
                  )}

                  <div className="flex gap-2 justify-end pt-1">
                    <button className="btn btn-ghost" onClick={() => setPwEmployee(null)} disabled={pending}>
                      Cancel
                    </button>
                    {pwCustom.trim() ? (
                      <button className="btn" onClick={() => handleSetPassword(true)} disabled={pending}>
                        {pending ? "Setting…" : "Set this password"}
                      </button>
                    ) : (
                      <button className="btn" onClick={() => handleSetPassword(false)} disabled={pending}>
                        {pending ? "Generating…" : "Generate & set"}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="p-3 bg-good/10 border-[1.5px] border-good rounded-y2k">
                    <p className="text-sm font-bold text-good mb-2">
                      {justInvited
                        ? `✓ ${pwEmployee.name}'s account is ready! Share these so they can log in:`
                        : `✓ Password set! Share these with ${pwEmployee.name}:`}
                    </p>
                    <div className="space-y-2">
                      <CredentialRow label="Login URL" value="https://hub.dsvdigital.com/login" />
                      <CredentialRow label="Email" value={pwResult.email} />
                      <CredentialRow label="Password" value={pwResult.password} big />
                    </div>
                  </div>
                  <p className="text-[12px] text-ink-soft italic">
                    Tip: copy all three and send them in one message. They can change the password
                    anytime from their profile after logging in.
                  </p>
                  <div className="flex gap-2 justify-end">
                    <button
                      className="btn btn-ghost"
                      onClick={() => {
                        const text = `DSV Digital Hub login:\nhttps://hub.dsvdigital.com/login\nEmail: ${pwResult.email}\nPassword: ${pwResult.password}`;
                        navigator.clipboard.writeText(text);
                        showToast("✓ Copied all login details");
                      }}
                    >
                      📋 Copy all
                    </button>
                    <button className="btn" onClick={() => setPwEmployee(null)}>
                      Done
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <div className="bg-paper border-[1.5px] border-dashed border-line rounded-y2k p-8 text-center text-ink-soft">
          <p className="text-sm">No matches. Try widening your filter.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((emp) => (
            <li
              key={emp.id}
              className={`bg-paper border-[1.5px] border-graphite rounded-y2k shadow-y2k-2 p-4 ${
                !emp.is_active ? "opacity-60" : ""
              }`}
            >
              <div className="flex items-start gap-3">
                {/* Avatar */}
                <div className="w-14 h-14 rounded-full border-[1.5px] border-graphite overflow-hidden bg-cream shrink-0 flex items-center justify-center">
                  {emp.photo_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={emp.photo_url} alt={emp.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-serif font-bold text-lg">{emp.name.slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <strong className="font-serif font-semibold text-base">{emp.name}</strong>
                    {emp.role === "admin" && (
                      <span className="text-[10px] tracking-[0.1em] uppercase font-bold px-2 py-0.5 rounded-full bg-graphite text-paper">
                        Admin
                      </span>
                    )}
                    {emp.employment_status && (
                      <span
                        className={`text-[10px] tracking-[0.1em] uppercase font-bold px-2 py-0.5 rounded-full border-[1.5px] border-graphite ${
                          STATUS_PILL[emp.employment_status] ?? "bg-cream"
                        }`}
                      >
                        {STATUS_LABELS[emp.employment_status] ?? emp.employment_status}
                      </span>
                    )}
                    {emp.email?.endsWith("@placeholder.invalid") && (
                      <span className="text-[10px] tracking-[0.1em] uppercase font-bold px-2 py-0.5 rounded-full bg-bubblegum border-[1.5px] border-graphite">
                        ✉️ Needs email
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-soft mt-0.5 truncate">
                    {emp.email?.endsWith("@placeholder.invalid")
                      ? <span className="italic text-ink-faint">No email yet — click Edit to add one</span>
                      : (emp.email ?? "no email")}
                  </p>
                  {emp.company_client && (
                    <p className="text-xs text-ink-soft mt-0.5 truncate">📍 {emp.company_client}</p>
                  )}
                  {emp.member_since && (
                    <p className="text-[10px] text-ink-faint mt-1">
                      Member since {formatDate(emp.member_since)}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-2 mt-3 flex-wrap text-xs">
                <button
                  onClick={() => setEditing(emp)}
                  disabled={pending}
                  className="font-bold text-graphite underline-offset-2 hover:underline"
                >
                  ✏️ Edit
                </button>
                {emp.is_active && emp.email && !emp.email.endsWith("@placeholder.invalid") && (
                  <button
                    onClick={() => openPasswordModal(emp)}
                    disabled={pending}
                    className="font-bold text-graphite underline-offset-2 hover:underline"
                    title="Set a password directly — no email needed"
                  >
                    🔑 Set password
                  </button>
                )}
                {emp.is_active && emp.email && !emp.email.endsWith("@placeholder.invalid") && (
                  <button
                    onClick={() => handleResend(emp)}
                    disabled={pending}
                    className="font-bold text-bronze underline-offset-2 hover:underline"
                  >
                    📧 Email link
                  </button>
                )}
                {/* Admin role toggle — hidden for self (can't toggle own status) */}
                {emp.is_active && emp.id !== currentUserId && (
                  <button
                    onClick={() => handleToggleAdmin(emp)}
                    disabled={pending}
                    className={`font-bold underline-offset-2 hover:underline ${
                      emp.role === "admin" ? "text-error" : "text-good"
                    }`}
                    title={
                      emp.role === "admin"
                        ? "Demote to regular employee"
                        : "Promote to admin"
                    }
                  >
                    {emp.role === "admin" ? "🔓 Remove admin" : "🔐 Make admin"}
                  </button>
                )}
                {emp.is_active ? (
                  emp.role !== "admin" && (
                    <button
                      onClick={() => handleDeactivate(emp)}
                      disabled={pending}
                      className="font-bold text-error underline-offset-2 hover:underline ml-auto"
                    >
                      🚪 Deactivate
                    </button>
                  )
                ) : (
                  <button
                    onClick={() => handleReactivate(emp)}
                    disabled={pending}
                    className="font-bold text-good underline-offset-2 hover:underline ml-auto"
                  >
                    ↺ Reactivate
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Invite modal */}
      {inviting && (
        <EmployeeForm
          mode="invite"
          onClose={() => setInviting(false)}
          onSubmit={handleInvite}
          pending={pending}
        />
      )}

      {/* Edit modal */}
      {editing && (
        <EmployeeForm
          mode="edit"
          employee={editing}
          onClose={() => setEditing(null)}
          onSubmit={handleUpdate}
          pending={pending}
        />
      )}
    </div>
  );
}

function EmployeeForm({
  mode,
  employee,
  onClose,
  onSubmit,
  pending,
}: {
  mode: "invite" | "edit";
  employee?: Employee;
  onClose: () => void;
  onSubmit: (fd: FormData) => void;
  pending: boolean;
}) {
  const [photoPreview, setPhotoPreview] = useState<string | null>(
    employee?.photo_url ?? null,
  );
  const [photoError, setPhotoError] = useState<string | null>(null);

  function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("Photo over 2 MB");
      e.target.value = "";
      return;
    }
    setPhotoPreview(URL.createObjectURL(file));
  }

  return (
    <div
      className="fixed inset-0 z-[150] bg-graphite/60 flex items-center justify-center p-5"
      onClick={() => !pending && onClose()}
    >
      <form
        action={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-paper rounded-y2k max-w-lg w-full border-[1.5px] border-graphite overflow-hidden shadow-y2k-4 max-h-[90vh] flex flex-col"
      >
        <div className="px-5 pt-4 pb-3 border-b-[1.5px] border-graphite bg-cream">
          <h3 className="font-serif text-lg font-semibold">
            {mode === "invite" ? "Invite a new employee" : "Edit profile"}
          </h3>
          {mode === "invite" && (
            <p className="text-xs text-ink-soft mt-0.5">
              Creates their account right away and gives you a password to hand over — no email needed.
            </p>
          )}
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-3">
          {employee?.id && <input type="hidden" name="id" value={employee.id} />}

          {/* Photo */}
          <div className="flex items-start gap-3">
            <div className="w-20 h-20 rounded-full border-[1.5px] border-graphite overflow-hidden bg-cream shrink-0 flex items-center justify-center">
              {photoPreview ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <span className="text-3xl text-ink-faint">👤</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <label className="label" htmlFor="emp-photo">Employee photo (optional, 2 MB max)</label>
              <input
                id="emp-photo"
                name="photo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhoto}
                className="block w-full text-xs text-ink-soft file:mr-2 file:py-1 file:px-2 file:rounded-full file:border-[1.5px] file:border-graphite file:bg-paper file:text-xs file:font-bold file:cursor-pointer"
              />
              {photoError && <p className="text-[10px] text-error mt-1">{photoError}</p>}
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="label" htmlFor="emp-name">Name *</label>
            <input
              id="emp-name"
              name="name"
              type="text"
              defaultValue={employee?.name ?? ""}
              className="input"
              required
              maxLength={80}
            />
          </div>

          {/* Email */}
          <div>
            <label className="label" htmlFor="emp-email">
              Email {mode === "invite" ? "*" : ""}
              {employee?.email?.endsWith("@placeholder.invalid") && (
                <span className="ml-2 text-[10px] tracking-wider uppercase font-bold px-2 py-0.5 rounded-full bg-bubblegum border border-graphite">
                  Placeholder
                </span>
              )}
            </label>
            <input
              id="emp-email"
              name="email"
              type="email"
              defaultValue={
                employee?.email?.endsWith("@placeholder.invalid") ? "" : employee?.email ?? ""
              }
              className="input"
              required={mode === "invite"}
              placeholder={
                employee?.email?.endsWith("@placeholder.invalid")
                  ? "Replace placeholder with the real email"
                  : "name@dsvdigital.com"
              }
            />
            {employee?.email?.endsWith("@placeholder.invalid") && (
              <p className="text-[10px] text-ink-soft mt-1 italic">
                This account has a placeholder email and can't receive invites yet. Set a real email to enable invites.
              </p>
            )}
          </div>

          {/* Company / Client */}
          <div>
            <label className="label" htmlFor="emp-company">Company / Client served</label>
            <input
              id="emp-company"
              name="company_client"
              type="text"
              defaultValue={employee?.company_client ?? ""}
              className="input"
              placeholder="e.g. Klook, Acme Corp, Internal team"
              maxLength={80}
            />
          </div>

          {/* Status */}
          <div>
            <label className="label" htmlFor="emp-status">Employment status</label>
            <select
              id="emp-status"
              name="employment_status"
              defaultValue={employee?.employment_status ?? ""}
              className="input"
            >
              <option value="">— Not set —</option>
              <option value="fulltime">Full-time</option>
              <option value="parttime">Part-time</option>
              <option value="contractor">Contractor</option>
              <option value="intern">Intern</option>
              <option value="leave">On leave</option>
              <option value="former">Former employee</option>
            </select>
          </div>

          {/* Phone */}
          <div>
            <label className="label" htmlFor="emp-phone">Phone number</label>
            <input
              id="emp-phone"
              name="phone"
              type="tel"
              defaultValue={employee?.phone ?? ""}
              className="input"
              placeholder="+63 917 ..."
              maxLength={30}
            />
          </div>

          {/* Member since */}
          <div>
            <label className="label" htmlFor="emp-since">Member since</label>
            <input
              id="emp-since"
              name="member_since"
              type="date"
              defaultValue={employee?.member_since ?? new Date().toISOString().slice(0, 10)}
              className="input"
            />
            <p className="text-[10px] text-ink-soft mt-1">Drives their work anniversary.</p>
          </div>

          {/* Birthday */}
          <div>
            <label className="label" htmlFor="emp-birthday">Birthday</label>
            <input
              id="emp-birthday"
              name="birthday"
              type="date"
              defaultValue={employee?.birthday ?? ""}
              className="input"
            />
            <p className="text-[10px] text-ink-soft mt-1">
              Only the day and month are ever shown — never the year or their age.
            </p>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-line bg-cream flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={pending} className="btn btn-ghost">
            Cancel
          </button>
          <button type="submit" disabled={pending} className="btn">
            {pending ? "Saving…" : mode === "invite" ? "Send invite" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
}

function CredentialRow({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] tracking-[0.1em] uppercase font-bold text-ink-soft w-20 shrink-0">
        {label}
      </span>
      <code className={`flex-1 bg-paper border border-line rounded px-2 py-1 ${big ? "text-base font-bold" : "text-sm"} break-all`}>
        {value}
      </code>
      <button
        onClick={() => navigator.clipboard.writeText(value)}
        className="text-bronze text-xs font-bold hover:underline shrink-0"
        title="Copy"
      >
        copy
      </button>
    </div>
  );
}
