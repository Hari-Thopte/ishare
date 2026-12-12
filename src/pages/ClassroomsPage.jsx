import { Check, Copy, Download, GraduationCap, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader.jsx'
import { CurriculumBuilderModal } from '../components/CurriculumBuilderModal.jsx'
import { api } from '../lib/api.js'

export const escapeCsvCell = (cell) => {
  const text = String(cell ?? '')
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
}

export function ClassroomsPage() {
  const [classrooms, setClassrooms] = useState(/** @type {import('../types.d.ts').ClassroomRecord[]} */ ([]))
  const [loading, setLoading] = useState(true)
  const [selectedClass, setSelectedClass] = useState(/** @type {import('../types.d.ts').ClassroomRecord | null} */ (null))
  const [classReport, setClassReport] = useState(/** @type {import('../types.d.ts').ClassroomProgressReport | null} */ (null))
  const [joinCode, setJoinCode] = useState('')
  const [newClassName, setNewClassName] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [curriculumModalOpen, setCurriculumModalOpen] = useState(false)
  const [assignmentDeadline, setAssignmentDeadline] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [copiedCode, setCopiedCode] = useState(false)

  const loadDetails = useCallback(async (id) => {
    try {
      const res = await api(`/classrooms/${id}`)
      setSelectedClass(res.classroom)
      if (res.classroom?.isTeacher) {
        try {
          const reportRes = await api(`/classrooms/${id}/report`)
          setClassReport(reportRes?.report || null)
        } catch {
          setClassReport(null)
        }
      } else {
        setClassReport(null)
      }
    } catch {
      // ignore
    }
  }, [])

  const loadClassrooms = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api('/classrooms')
      setClassrooms(res.classrooms || [])
      if (res.classrooms?.length && !selectedClass) {
        loadDetails(res.classrooms[0].id)
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [loadDetails, selectedClass])

  useEffect(() => {
    loadClassrooms()
  }, [loadClassrooms])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!newClassName.trim()) return
    try {
      const res = await api('/classrooms', {
        method: 'POST',
        body: JSON.stringify({
          name: newClassName.trim(),
          assignedLessons: [
            { slug: 'everyday-greetings', title: 'Everyday Greetings', dueAt: assignmentDeadline || undefined },
            { slug: 'everyday-needs', title: 'Everyday Needs', dueAt: assignmentDeadline || undefined },
          ],
        }),
      })
      setNewClassName('')
      setAssignmentDeadline('')
      setCreateOpen(false)
      setStatusMessage(`Classroom created: code ${res.classroom.code}`)
      loadClassrooms()
    } catch (err) {
      setStatusMessage(err.message)
    }
  }

  const handleJoin = async (e) => {
    e.preventDefault()
    if (!joinCode.trim()) return
    try {
      await api('/classrooms/join', {
        method: 'POST',
        body: JSON.stringify({ code: joinCode.trim() }),
      })
      setJoinCode('')
      setStatusMessage('Joined classroom successfully!')
      loadClassrooms()
    } catch (err) {
      setStatusMessage(err.message)
    }
  }

  const copyInvite = (code) => {
    navigator.clipboard?.writeText(code)
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2000)
  }

  const downloadCsv = () => {
    if (!selectedClass) return
    const activeReports = classReport?.studentReports || selectedClass.studentReports || []
    const reportById = new Map(activeReports.map((report) => [report.id, report]))
    /** @type {Array<Array<string | number>>} */
    const rows = [['Student', 'XP', 'Streak', 'Completed levels', 'Attempts', 'Average score', 'Last active', 'Weak signs']]
    ;(selectedClass.students || []).forEach((student) => {
      const report = reportById.get(student.id)
      const weak = (report?.weakSigns || []).map((w) => `${w.term} (${w.count})`).join('; ')
      rows.push([
        student.name,
        report?.xp ?? student.xp ?? 0,
        report?.streak ?? student.streak ?? 0,
        report?.completedLevels || 0,
        report?.attempts || 0,
        report?.averageScore || 0,
        report?.lastPracticedAt ? new Date(report.lastPracticedAt).toLocaleDateString() : '—',
        weak || 'None',
      ])
    })
    const csv = rows.map((row) => row.map((cell) => `"${escapeCsvCell(cell).replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${selectedClass.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-progress.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow="TEACHER & CLASSROOM MODE"
        title="Inclusive ISL learning for schools"
        copy="Create a classroom, assign lesson tracks, and monitor student signing milestones. Designed for schools for the Deaf and inclusive educators."
      />

      {statusMessage && <div className="mt-4 rounded-xl bg-[var(--lime)]/50 p-4 text-xs font-bold text-[var(--ink)]">{statusMessage}</div>}

      <div className="mt-8 flex flex-wrap gap-4">
        <form onSubmit={handleJoin} className="flex gap-2">
          <input
            className="field text-xs font-bold uppercase tracking-wider"
            placeholder="ENTER CLASS CODE (E.G. ISL-XXXX)"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
          />
          <button type="submit" className="button button-dark text-xs">
            Join Class
          </button>
        </form>

        <button onClick={() => setCreateOpen(true)} className="button button-ghost text-xs">
          <Plus size={16} /> New Classroom
        </button>

        <button onClick={() => setCurriculumModalOpen(true)} className="button button-ghost text-xs">
          <GraduationCap size={16} /> Curriculum Builder
        </button>
      </div>

      {createOpen && (
        <form onSubmit={handleCreate} className="mt-4 max-w-md rounded-2xl bg-white p-5 shadow-md border border-black/10">
          <h4 className="font-display text-sm font-bold">Create Classroom</h4>
          <input
            className="field mt-3 text-xs"
            placeholder="Classroom name (e.g. Grade 4 - Sign Language Club)"
            value={newClassName}
            onChange={(e) => setNewClassName(e.target.value)}
            required
          />
          <label className="field-label mt-3 block text-xs">
            Assignment deadline (optional)
            <input
              type="date"
              className="field mt-1 text-xs"
              value={assignmentDeadline}
              onChange={(e) => setAssignmentDeadline(e.target.value)}
            />
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="button button-ghost text-xs">
              Cancel
            </button>
            <button type="submit" className="button button-dark text-xs">
              Save Classroom
            </button>
          </div>
        </form>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-3">
          <h3 className="font-display text-lg font-bold">Your Classrooms</h3>
          {loading ? (
            <p className="text-xs text-[var(--muted)]">Loading classrooms...</p>
          ) : classrooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/15 p-6 text-center text-xs text-[var(--muted)]">
              No classrooms yet. Create one or join with a code above.
            </div>
          ) : (
            classrooms.map((c) => {
              const active = selectedClass?.id === c.id
              return (
                <button
                  key={c.id}
                  onClick={() => loadDetails(c.id)}
                  className={`w-full rounded-2xl p-5 text-left transition ${
                    active ? 'bg-[var(--coral)] text-white shadow-md' : 'bg-white hover:bg-black/5 shadow-xs border border-black/5'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold">{c.name}</span>
                    <span className={`text-[10px] font-bold ${active ? 'text-white/80' : 'text-[var(--muted)]'}`}>Code: {c.code}</span>
                  </div>
                  <p className={`mt-1 text-xs ${active ? 'text-white/80' : 'text-[var(--muted)]'}`}>Teacher: {c.teacherName}</p>
                </button>
              )
            })
          )}
        </div>

        {selectedClass && (
          <div className="rounded-[2.5rem] bg-white p-8 shadow-lg border border-black/5">
            <div className="flex items-start justify-between">
              <div>
                <span className="rounded-full bg-[var(--yellow)] px-3 py-1 text-xs font-bold uppercase tracking-wider">
                  {selectedClass.isTeacher ? 'Teacher View' : 'Student Enrollment'}
                </span>
                <h2 className="mt-3 font-display text-3xl font-bold">{selectedClass.name}</h2>
                <p className="text-xs text-[var(--muted)]">Led by {selectedClass.teacherName}</p>
              </div>

              <button
                onClick={() => copyInvite(selectedClass.code)}
                className="flex items-center gap-1.5 rounded-full border border-black/10 bg-black/5 px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:bg-black/10"
              >
                {copiedCode ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                <span>{selectedClass.code}</span>
              </button>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-black/[.03] p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Enrolled Students</span>
                <p className="mt-1 font-display text-3xl font-bold">{selectedClass.studentCount || 0}</p>
              </div>
              <div className="rounded-2xl bg-black/[.03] p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Assigned Modules</span>
                <p className="mt-1 font-display text-3xl font-bold">{selectedClass.assignedLessons?.length || 0}</p>
              </div>
            </div>

            <div className="mt-8">
              <h4 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--muted)]">Assigned Tracks</h4>
              <div className="mt-3 space-y-2">
                {(selectedClass.assignedLessons || []).map((lesson, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded-xl bg-black/[.02] p-3 text-xs">
                    <span className="font-bold">{lesson.title}</span>
                    <span className="text-[var(--muted)]">
                      {lesson.dueAt ? `Due ${new Date(lesson.dueAt).toLocaleDateString()}` : 'Core ISL Curriculum'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {selectedClass.isTeacher && (
              <div className="mt-8 rounded-2xl border border-black/8 bg-black/[.02] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--muted)]">
                      Classroom Progress Report
                    </h4>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      Per-classroom completion, assessment scores, and weak-sign diagnostics
                    </p>
                  </div>
                  <button onClick={downloadCsv} className="button button-ghost !px-3 !py-2 text-xs">
                    <Download size={14} /> Export CSV
                  </button>
                </div>

                {(() => {
                  const activeSummary = classReport?.summary || selectedClass.summary
                  if (!activeSummary) return null
                  return (
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl bg-white p-3 shadow-2xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Class Average</span>
                        <p className="mt-1 font-display text-xl font-bold">{activeSummary.averageScore}%</p>
                      </div>
                      <div className="rounded-xl bg-white p-3 shadow-2xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Active Students</span>
                        <p className="mt-1 font-display text-xl font-bold">
                          {activeSummary.activeStudents}/{activeSummary.totalStudents}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white p-3 shadow-2xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Track Completion</span>
                        <p className="mt-1 font-display text-xl font-bold">{activeSummary.assignmentCompletionRate}%</p>
                      </div>
                      <div className="rounded-xl bg-white p-3 shadow-2xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Total Class XP</span>
                        <p className="mt-1 font-display text-xl font-bold">{activeSummary.totalXp}</p>
                      </div>
                    </div>
                  )
                })()}

                {(() => {
                  const breakdown = classReport?.lessonBreakdown || selectedClass.lessonBreakdown || []
                  if (!breakdown.length) return null
                  return (
                    <div className="mt-5">
                      <h5 className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">Module Breakdown</h5>
                      <div className="mt-2 space-y-2">
                        {breakdown.map((mod) => (
                          <div key={mod.slug} className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-xs">
                            <span className="font-semibold">{mod.title}</span>
                            <span className="text-[var(--muted)]">
                              {mod.completedStudents} completed · {mod.attemptedStudents} attempted · {mod.averageScore}% avg
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })()}
              </div>
            )}

            {selectedClass.isTeacher && (
              <div className="mt-8">
                <div className="flex items-center justify-between gap-4">
                  <h4 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--muted)]">Student Roster</h4>
                </div>
                {selectedClass.students?.length ? (
                  <div className="mt-3 divide-y divide-black/5">
                    {selectedClass.students.map((student) => {
                      const activeReports = classReport?.studentReports || selectedClass.studentReports || []
                      const report = activeReports.find((item) => item.id === student.id)
                      return (
                        <div key={student.id} className="py-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span>
                              <span className="font-semibold">{student.name}</span>
                              <span className="ml-2 text-[var(--muted)]">
                                {report?.completedLevels || 0} levels · {report?.attempts || 0} attempts · {report?.averageScore || 0}%
                                {report?.lastPracticedAt ? ` · active ${new Date(report.lastPracticedAt).toLocaleDateString()}` : ''}
                              </span>
                            </span>
                            <span className="font-bold text-[var(--green)]">
                              {student.xp || 0} XP{report?.streak ? ` · ${report.streak}d streak` : ''}
                            </span>
                          </div>
                          {report?.weakSigns && report.weakSigns.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--coral)]">Weak signs:</span>
                              {report.weakSigns.map((ws) => (
                                <span
                                  key={ws.term}
                                  className="rounded-md bg-[var(--coral-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink)]"
                                >
                                  {ws.term} ({ws.count} missed)
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-[var(--muted)]">
                    Share invite code <strong>{selectedClass.code}</strong> with students to enroll them.
                  </p>
                )}
              </div>
            )}
            {selectedClass.isTeacher && (
              <div className="mt-7 rounded-2xl bg-[var(--yellow)]/30 p-5">
                <h4 className="font-display text-sm font-bold">Most-missed signs</h4>
                {selectedClass.mostMissedSigns?.length ? (
                  <ul className="mt-3 space-y-1 text-xs">
                    {selectedClass.mostMissedSigns.map((item) => (
                      <li key={item.term} className="flex justify-between">
                        <span>{item.term}</span>
                        <strong>{item.count} misses</strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-[var(--muted)]">No missed-sign data yet.</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <CurriculumBuilderModal
        isOpen={curriculumModalOpen}
        onClose={() => setCurriculumModalOpen(false)}
        classrooms={classrooms}
        onCurriculumCreated={(curriculum) => setStatusMessage(`Curriculum "${curriculum.title}" published successfully.`)}
      />
    </div>
  )
}
