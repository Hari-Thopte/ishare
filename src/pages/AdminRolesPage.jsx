import { History, Shield, UserCog, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader.jsx'
import { api } from '../lib/api.js'
import { useAuth } from '../context/AuthContext.jsx'

export function AdminRolesPage() {
  const { user } = useAuth()
  const [users, setUsers] = useState(/** @type {import('../types.d.ts').UserProfile[]} */ ([]))
  const [auditLogs, setAuditLogs] = useState(/** @type {import('../types.d.ts').AuditLogEntry[]} */ ([]))
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('users') // 'users' | 'logs'
  const [selectedUser, setSelectedUser] = useState(/** @type {import('../types.d.ts').UserProfile | null} */ (null))
  const [newRole, setNewRole] = useState('teacher')
  const [reason, setReason] = useState('')
  const [adminSecret, setAdminSecret] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isAuthorized = Boolean(user?.role === 'admin')

  const loadData = useCallback(async () => {
    setLoading(true)
    setErrorMessage('')
    try {
      const data = await api('/admin/roles')
      setUsers(data.users || [])
      setAuditLogs(data.auditLogs || [])
    } catch (err) {
      setErrorMessage(err.message || 'Could not load admin data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthorized) loadData()
  }, [isAuthorized, loadData])

  const handleRoleChange = async (e) => {
    e.preventDefault()
    if (!selectedUser) return
    setSubmitting(true)
    setStatusMessage('')
    setErrorMessage('')

    try {
      const result = await api('/admin/roles', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: selectedUser.id,
          role: newRole,
          reason: reason || `Updated role to ${newRole}`,
          adminSecret,
        }),
      })

      setStatusMessage(result.message || 'Role updated successfully.')
      setSelectedUser(null)
      setReason('')
      setAdminSecret('')
      loadData()
    } catch (err) {
      setErrorMessage(err.message || 'Role change failed.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!isAuthorized) {
    return (
      <div className="page-wrap">
        <div className="mt-12 rounded-[2rem] border border-[var(--coral)] bg-[var(--coral-soft)] p-8 text-center">
          <Shield size={40} className="mx-auto text-[var(--coral)]" />
          <h2 className="mt-4 font-display text-2xl font-bold">Administrative Access Restricted</h2>
          <p className="mt-2 text-xs leading-5 text-[var(--ink)]/70">
            Role management and audit logging are restricted to authorized personnel and verified educators.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="ACCESS CONTROL & GOVERNANCE"
        title="Role Management & Audit Log"
        copy="Manage platform permissions with strict administrative verification and inspect the immutable audit trail."
        action={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                activeTab === 'users' ? 'bg-[var(--dark-panel)] text-white' : 'bg-black/5 hover:bg-black/10'
              }`}
            >
              <Users size={14} className="mr-1.5 inline" /> User Roles
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                activeTab === 'logs' ? 'bg-[var(--dark-panel)] text-white' : 'bg-black/5 hover:bg-black/10'
              }`}
            >
              <History size={14} className="mr-1.5 inline" /> Audit Log ({auditLogs.length})
            </button>
          </div>
        }
      />

      {statusMessage && (
        <div className="mt-6 rounded-xl bg-[var(--lime)] p-3 text-xs font-bold text-[var(--ink)]" role="status">
          ✓ {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="mt-6 rounded-xl bg-red-100 p-3 text-xs font-bold text-red-800" role="alert">
          ⚠️ {errorMessage}
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-xs text-[var(--muted)]">Loading administrative records...</p>
      ) : activeTab === 'users' ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h3 className="font-display text-xl font-bold">Platform Users</h3>
            <p className="mt-1 text-xs text-[var(--muted)]">Select any account to update permissions with admin verification.</p>

            <div className="mt-4 divide-y divide-black/5 rounded-[2rem] border border-black/8 bg-white overflow-hidden shadow-sm">
              {users.map((u) => (
                <div key={u.id} className="flex items-center justify-between p-4 hover:bg-black/[.015]">
                  <div>
                    <h4 className="font-bold text-sm">{u.name}</h4>
                    <p className="text-xs text-[var(--muted)]">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        u.role === 'verified_reviewer'
                          ? 'bg-[var(--lime)] text-[var(--ink)]'
                          : u.role === 'teacher'
                            ? 'bg-[var(--blue)] text-[var(--ink)]'
                            : 'bg-black/5 text-[var(--muted)]'
                      }`}
                    >
                      {u.role}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUser(u)
                        setNewRole(u.role === 'learner' ? 'teacher' : u.role === 'teacher' ? 'verified_reviewer' : 'learner')
                      }}
                      className="button button-ghost !py-1 !px-3 text-xs"
                    >
                      <UserCog size={13} className="mr-1 inline" /> Edit Role
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-xl font-bold">Modify Permissions</h3>
            <p className="mt-1 text-xs text-[var(--muted)]">Requires an authenticated administrator session and ADMIN_SECRET.</p>

            {selectedUser ? (
              <form onSubmit={handleRoleChange} className="mt-4 rounded-[2rem] border border-black/8 bg-white p-6 shadow-sm">
                <div className="rounded-xl bg-black/[.03] p-3 text-xs">
                  <span className="font-semibold text-[var(--muted)]">Editing:</span>
                  <p className="font-bold text-sm mt-0.5">{selectedUser.name}</p>
                  <p className="text-[11px] text-[var(--muted)]">{selectedUser.email}</p>
                </div>

                <div className="mt-4">
                  <label htmlFor="role-select" className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider">
                    New Role
                  </label>
                  <select
                    id="role-select"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-black/15 bg-white p-2.5 text-xs font-bold"
                  >
                    <option value="learner">Learner (Standard)</option>
                    <option value="teacher">Teacher (Classroom Creator)</option>
                    <option value="verified_reviewer">Verified Reviewer (Sign Moderator)</option>
                  </select>
                </div>

                <div className="mt-4">
                  <label htmlFor="reason-input" className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider">
                    Audit Reason
                  </label>
                  <input
                    id="reason-input"
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Verified ISL educator certification"
                    className="mt-1 w-full rounded-xl border border-black/15 bg-white p-2.5 text-xs"
                  />
                </div>

                <div className="mt-4">
                  <label htmlFor="admin-secret-input" className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider">
                    Admin secret
                  </label>
                  <input
                    id="admin-secret-input"
                    type="password"
                    value={adminSecret}
                    onChange={(e) => setAdminSecret(e.target.value)}
                    autoComplete="off"
                    required
                    className="mt-1 w-full rounded-xl border border-black/15 bg-white p-2.5 text-xs"
                  />
                </div>

                <div className="mt-6 flex gap-2">
                  <button type="submit" disabled={submitting} className="button button-dark flex-1 justify-center text-xs">
                    {submitting ? 'Applying...' : 'Confirm Role Change'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUser(null)
                      setAdminSecret('')
                    }}
                    className="button button-ghost !px-3 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 rounded-[2rem] border border-dashed border-black/15 p-8 text-center text-xs text-[var(--muted)]">
                Select a user from the list to modify their role.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-8">
          <h3 className="font-display text-xl font-bold">Administrative Audit Log</h3>
          <p className="mt-1 text-xs text-[var(--muted)]">Tamper-evident record of role transitions and permission grants.</p>

          <div className="mt-4 overflow-hidden rounded-[2rem] border border-black/8 bg-white shadow-sm">
            {auditLogs.length === 0 ? (
              <div className="p-12 text-center text-xs text-[var(--muted)]">No role changes recorded in the audit log yet.</div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-black/5 bg-black/[.02] text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  <tr>
                    <th className="p-4">Timestamp</th>
                    <th className="p-4">Actor</th>
                    <th className="p-4">Target User</th>
                    <th className="p-4">Transition</th>
                    <th className="p-4">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-black/[.015]">
                      <td className="p-4 font-mono text-[11px] text-[var(--muted)]">{new Date(log.timestamp).toLocaleString()}</td>
                      <td className="p-4 font-bold">{log.actorName || log.actorId}</td>
                      <td className="p-4 font-medium">{log.targetUserName || log.targetUserId}</td>
                      <td className="p-4">
                        <span className="font-mono text-[10px] text-[var(--muted)]">{log.previousRole}</span>
                        <span className="mx-1.5 font-bold">→</span>
                        <span className="font-bold text-[var(--ink)]">{log.newRole}</span>
                      </td>
                      <td className="p-4 text-[var(--muted)]">{log.reason || 'Role bootstrap'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
