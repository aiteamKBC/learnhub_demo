import { MailPlus, MoreHorizontal, Pause, Pencil, Play, Search, Send, UserCog, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { day, SearchBox, Toolbar } from '@/features/console/money-ui'
import { PersonCell } from '@/features/console/people-ui'
import { ConfirmDialog, DetailSheet, LoadMore, StatusPill, useTabParam } from '@/features/console/ui'
import { useStaffPerm } from '@/features/identity/auth'
import { useDebounced } from '@/features/org/ui'
import {
  type StaffFilters,
  type StaffMember,
  type StaffOptions,
  useCancelStaffInvite,
  useInviteStaff,
  useReactivateStaff,
  useResendStaffInvite,
  useStaffInvites,
  useStaffList,
  useStaffOptions,
  useSuspendStaff,
  useUpdateStaff,
} from '@/features/staff/people'
import { useUrlState } from '@/lib/url-state'

const err = (e: unknown) => toast.error((e as Error).message)
type Role = StaffOptions['roles'][number]

/** The areas a set of roles opens, in the server's landing order. */
function opened(roles: Role[], ids: string[], options: StaffOptions) {
  const keys = new Set(roles.filter((r) => ids.includes(r.id)).flatMap((r) => r.areas))
  return options.areas.filter((a) => keys.has(a.key))
}

/** The main area to suggest for these roles: the first opened area that is one of their real
 * jobs (`home_areas`), else the first opened area. Same rule as the sign-in landing. */
function suggested(roles: Role[], ids: string[], options: StaffOptions) {
  const areas = opened(roles, ids, options)
  const home = new Set(roles.filter((r) => ids.includes(r.id)).flatMap((r) => r.home_areas))
  return (areas.find((a) => home.has(a.key)) ?? areas[0])?.key ?? ''
}

const areaLabel = (options: StaffOptions | undefined, key: string) => options?.areas.find((a) => a.key === key)?.label ?? key

// ---------------------------------------------------------------- shared form parts
function RolePicker({ options, value, onChange, locked = [] }: { options: StaffOptions; value: string[]; onChange: (ids: string[]) => void; locked?: string[] }) {
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">Roles</legend>
      {options.roles.map((r) => {
        const off = !r.givable || locked.includes(r.id)
        return (
          <label
            key={r.id}
            className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3 text-sm transition-colors duration-150 hover:bg-surface-2 has-[:checked]:border-primary/40 has-[:checked]:bg-primary-soft/40 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
          >
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={value.includes(r.id)} disabled={off} onChange={() => toggle(r.id)} />
            <span className="min-w-0">
              <span className="font-medium">{r.name}</span>
              {r.description ? <span className="block text-muted">{r.description}</span> : null}
              <span className="mt-1 block text-xs text-muted">
                {!r.givable ? 'It has access you don’t have, so you can’t give or take it.' : r.areas.length ? `Opens: ${r.areas.map((a) => areaLabel(options, a)).join(', ')}` : 'Opens no area on its own.'}
              </span>
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}

function AreaSelect({ options, roleIds, value, onChange }: { options: StaffOptions; roleIds: string[]; value: string; onChange: (v: string) => void }) {
  const areas = opened(options.roles, roleIds, options)
  return (
    <Field label="Main area" hint={areas.length ? 'Where they land after signing in. They can switch to their other areas from the menu.' : 'Choose a role that opens an area first.'}>
      {(p) => (
        <NativeSelect {...p} value={value} onChange={(e) => onChange(e.target.value)} disabled={!areas.length} required>
          {areas.length ? null : <option value="">No area yet</option>}
          {areas.map((a) => (
            <option key={a.key} value={a.key}>
              {a.label}
            </option>
          ))}
        </NativeSelect>
      )}
    </Field>
  )
}

// ---------------------------------------------------------------- invite
function InviteDialog({ open, onOpenChange, options }: { open: boolean; onOpenChange: (o: boolean) => void; options: StaffOptions | undefined }) {
  const invite = useInviteStaff()
  const [emails, setEmails] = useState('')
  const [name, setName] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [roleIds, setRoleIds] = useState<string[]>([])
  const [area, setArea] = useState('')
  const list = emails.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean)
  const areas = options ? opened(options.roles, roleIds, options) : []
  const mainArea = areas.some((a) => a.key === area) ? area : options ? suggested(options.roles, roleIds, options) : ''
  const reset = () => (setEmails(''), setName(''), setJobTitle(''), setRoleIds([]), setArea(''))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!list.length) return toast.error('Enter at least one email address.')
    if (!roleIds.length) return toast.error('Choose at least one role.')
    invite.mutate(
      { emails: list, name: list.length === 1 ? name.trim() : '', job_title: jobTitle.trim(), role_ids: roleIds, main_area: mainArea },
      {
        onSuccess: (r) => (toast.success(r.invites.length === 1 ? `Invitation sent to ${r.invites[0].email}` : `${r.invites.length} invitations sent`), onOpenChange(false), reset()),
        onError: err,
      },
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Invite staff" description="We email each person a link (valid for 7 days). They join the staff with these roles when they accept it.">
        {!options ? (
          <Skeleton className="h-64" />
        ) : (
          <form className="grid gap-4" onSubmit={submit}>
            <Field label="Email addresses" hint="One or more, separated by commas or new lines (up to 20).">
              {(p) => <Textarea {...p} rows={2} value={emails} onChange={(e) => setEmails(e.target.value)} required autoComplete="off" />}
            </Field>
            {list.length <= 1 ? <Field label="Name" hint="Used in the greeting (optional).">{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoComplete="off" />}</Field> : null}
            <Field label="Job title (optional)">{(p) => <Input {...p} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={120} autoComplete="off" />}</Field>
            <RolePicker options={options} value={roleIds} onChange={setRoleIds} />
            <AreaSelect options={options} roleIds={roleIds} value={mainArea} onChange={setArea} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={invite.isPending} disabled={!list.length || !roleIds.length || !mainArea}>
                <MailPlus /> {list.length > 1 ? `Send ${list.length} invitations` : 'Send invitation'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------- one person
function StaffPanel({ m, options, canEdit, onAction, onSaved }: { m: StaffMember; options: StaffOptions | undefined; canEdit: boolean; onAction: (kind: 'suspend' | 'reactivate') => void; onSaved: (m: StaffMember) => void }) {
  const update = useUpdateStaff()
  const [jobTitle, setJobTitle] = useState(m.job_title)
  const [roleIds, setRoleIds] = useState(m.roles.map((r) => r.id))
  const [area, setArea] = useState(m.main_area)
  const areas = options ? opened(options.roles, roleIds, options) : []
  const mainArea = areas.some((a) => a.key === area) ? area : options ? suggested(options.roles, roleIds, options) : ''
  const save = (e: FormEvent) => {
    e.preventDefault()
    // send the main area only when it was picked here: otherwise the server keeps it (or clears it
    // when the new roles no longer open it), and a first-area person isn't given one by accident
    const pickedArea = area !== m.main_area && mainArea ? { main_area: mainArea } : {}
    update.mutate({ id: m.id, job_title: jobTitle.trim(), role_ids: roleIds, ...pickedArea }, { onSuccess: (saved) => (toast.success('Changes saved'), onSaved(saved)), onError: err })
  }
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PersonCell name={m.name} email={m.email} extra={m.is_you ? <Badge tone="info">You</Badge> : null} />
        <StatusPill status={m.status} />
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted">Last signed in</dt>
          <dd>{m.last_login ? day(m.last_login) : 'Never'}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Areas they can open</dt>
          <dd>{m.areas.length ? m.areas.map((a) => areaLabel(options, a)).join(', ') : 'None'}</dd>
        </div>
      </dl>
      {m.is_superuser ? (
        <p className="rounded-lg bg-info-soft p-3 text-sm">This is a superuser account. It can open everything, whatever its roles.</p>
      ) : null}
      {!canEdit ? (
        <p className="text-sm text-muted">You can see staff but not change them. Ask someone who can invite staff.</p>
      ) : !options ? (
        <Skeleton className="h-64" />
      ) : (
        <form className="grid gap-4" onSubmit={save}>
          <Field label="Job title">{(p) => <Input {...p} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={120} />}</Field>
          <RolePicker options={options} value={roleIds} onChange={setRoleIds} />
          <AreaSelect options={options} roleIds={roleIds} value={mainArea} onChange={setArea} />
          <div className="flex flex-wrap justify-between gap-2">
            {m.is_you ? (
              <span />
            ) : m.status === 'suspended' ? (
              <Button type="button" variant="secondary" onClick={() => onAction('reactivate')}>
                <Play /> Restore access
              </Button>
            ) : (
              <Button type="button" variant="ghost" className="text-danger" onClick={() => onAction('suspend')}>
                <Pause /> Suspend access
              </Button>
            )}
            <Button type="submit" loading={update.isPending}>
              Save changes
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

function RowMenu({ m, canEdit, onOpen, onAction }: { m: StaffMember; canEdit: boolean; onOpen: () => void; onAction: (kind: 'suspend' | 'reactivate') => void }) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions for ${m.name}`} onClick={(e) => e.stopPropagation()}>
          <MoreHorizontal />
        </Button>
      </MenuTrigger>
      <MenuContent onClick={(e) => e.stopPropagation()}>
        <MenuItem onSelect={onOpen}>
          <Pencil /> {canEdit ? 'Edit roles and area' : 'Details'}
        </MenuItem>
        {canEdit && !m.is_you ? (
          m.status === 'suspended' ? (
            <MenuItem onSelect={() => onAction('reactivate')}>
              <Play /> Restore access
            </MenuItem>
          ) : (
            <MenuItem onSelect={() => onAction('suspend')}>
              <Pause /> Suspend access
            </MenuItem>
          )
        ) : null}
      </MenuContent>
    </Menu>
  )
}

// ---------------------------------------------------------------- invitations
function Invitations({ canEdit, onInvite, options }: { canEdit: boolean; onInvite: () => void; options: StaffOptions | undefined }) {
  const q = useStaffInvites()
  const resend = useResendStaffInvite()
  const cancel = useCancelStaffInvite()
  const [cancelling, setCancelling] = useState<{ id: string; email: string } | null>(null)
  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
  if (!q.data) return <Skeleton className="m-4 h-40" />
  if (!q.data.length)
    return (
      <EmptyState
        icon={<MailPlus />}
        title="No invitations waiting"
        body="People you invite appear here until they accept."
        action={
          canEdit ? (
            <Button size="sm" onClick={onInvite}>
              <MailPlus /> Invite staff
            </Button>
          ) : undefined
        }
      />
    )
  return (
    <>
      <ul className="stagger grid animate-reveal gap-3 p-3 sm:p-4">
        {q.data.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
            <div className="min-w-0">
              <PersonCell name={i.name} email={i.email} />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {i.roles.map((r) => (
                  <Badge key={r.id} tone="primary">
                    {r.name}
                  </Badge>
                ))}
                <Badge tone="neutral">Lands in {areaLabel(options, i.main_area)}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted">
                Sent {day(i.sent_at)}
                {i.invited_by ? ` by ${i.invited_by}` : ''}
                {i.send_count > 1 ? ` · sent ${i.send_count} times` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {i.expired ? <Badge tone="danger">Expired</Badge> : <Badge tone="info">Expires {day(i.expires_at)}</Badge>}
              {canEdit ? (
                <>
                  <Button size="sm" variant="secondary" loading={resend.isPending && resend.variables === i.id} onClick={() => resend.mutate(i.id, { onSuccess: () => toast.success(`Invitation sent again to ${i.email}`), onError: err })}>
                    <Send /> Resend
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setCancelling({ id: i.id, email: i.email })}>
                    <X /> Withdraw
                  </Button>
                </>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        title={`Withdraw the invitation to ${cancelling?.email ?? ''}?`}
        body="The link in their email stops working. You can invite them again later."
        confirmLabel="Withdraw invitation"
        loading={cancel.isPending}
        onConfirm={() => cancelling && cancel.mutate(cancelling.id, { onSuccess: () => (toast.success('Invitation withdrawn'), setCancelling(null)), onError: err })}
      />
    </>
  )
}

// ---------------------------------------------------------------- page
const TABS = ['staff', 'invitations'] as const

/** /people/staff (M29): everyone on the provider's staff, invitations, roles and main areas. */
export function StaffPage() {
  const canEdit = useStaffPerm('people.invite')
  const [tab, setTab] = useTabParam(TABS, 'staff')
  const [qText, setQText] = useUrlState('q')
  const q = useDebounced(qText.trim())
  const [status, setStatus] = useUrlState<NonNullable<StaffFilters['status']>>('status', '', { allowed: ['', 'active', 'suspended'] })
  const [role, setRole] = useUrlState('role')
  // role=none lists the staff holding no role (the People home's attention line links here)
  const filters: StaffFilters = role === 'none' ? { q, status, no_role: true } : { q, status, role }
  const list = useStaffList(filters)
  const options = useStaffOptions()
  const invites = useStaffInvites()
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const [openId, setOpenId] = useState<string | null>(null)
  // the last copy of the open person: a filter can drop them from the list after a change, and
  // the sheet must stay open on them (each change returns the updated person)
  const [snap, setSnap] = useState<StaffMember | null>(null)
  const open = rows.find((r) => r.id === openId) ?? (snap?.id === openId ? snap : undefined)
  const show = (m: StaffMember) => (setSnap(m), setOpenId(m.id))
  const [pending, setPending] = useState<{ kind: 'suspend' | 'reactivate'; m: StaffMember } | null>(null)
  // ?invite=1 opens the invite form (the People home's "Invite staff")
  const [inviteParam, setInviteParam] = useUrlState<'' | '1'>('invite', '', { allowed: ['', '1'] })
  const inviting = canEdit && inviteParam === '1'
  const setInviting = (o: boolean) => setInviteParam(o ? '1' : '')
  const suspend = useSuspendStaff()
  const reactivate = useReactivateStaff()
  const filtered = !!(q || status || role)
  const act = (m: StaffMember) => (kind: 'suspend' | 'reactivate') => setPending({ kind, m })

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Staff"
        description="Everyone on your staff: their roles, the areas they can open and where they land after signing in."
        actions={
          canEdit ? (
            <Button onClick={() => setInviting(true)}>
              <MailPlus /> Invite staff
            </Button>
          ) : undefined
        }
      />
      <Card>
        <Tabs value={tab} onValueChange={(v) => setTab(v as (typeof TABS)[number])}>
          <div className="px-5 pt-3">
            <TabsList aria-label="Staff lists">
              <TabsTrigger value="staff">
                <UserCog /> Staff
              </TabsTrigger>
              <TabsTrigger value="invitations">
                <MailPlus /> Invitations
                {invites.data?.length ? <Badge tone="neutral">{invites.data.length}</Badge> : null}
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="staff" className="pt-0">
            <Toolbar>
              <SearchBox value={qText} onChange={setQText} label="Search staff" placeholder="Search staff by name or email" className="sm:max-w-xs" />
              <NativeSelect aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as NonNullable<StaffFilters['status']>)} className="w-auto">
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </NativeSelect>
              <NativeSelect aria-label="Filter by role" value={role} onChange={(e) => setRole(e.target.value)} className="w-auto">
                <option value="">All roles</option>
                <option value="none">No role</option>
                {options.data?.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </NativeSelect>
            </Toolbar>
            {list.error ? (
              <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
            ) : list.isLoading ? (
              <div className="grid gap-3 p-4" aria-busy="true" aria-label="Loading staff">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-12" />
                ))}
              </div>
            ) : !rows.length ? (
              <EmptyState
                icon={filtered ? <Search /> : <UserCog />}
                title={filtered ? 'Nobody matches' : 'No staff yet'}
                body={filtered ? 'Try another name or clear the filters.' : 'Invite your colleagues and give them roles.'}
                action={
                  filtered ? (
                    <Button variant="secondary" onClick={() => (setQText(''), setStatus(''), setRole(''))}>
                      Clear filters
                    </Button>
                  ) : canEdit ? (
                    <Button onClick={() => setInviting(true)}>
                      <MailPlus /> Invite staff
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="animate-reveal">
                <ul className="stagger grid gap-3 p-3 md:hidden">
                  {rows.map((m) => (
                    <li key={m.id}>
                      <button type="button" onClick={() => show(m)} className="w-full rounded-lg border border-border bg-surface p-3 text-left shadow-sm transition-colors duration-150 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        <div className="flex items-start justify-between gap-3">
                          <PersonCell name={m.name} email={m.email} extra={m.is_you ? <Badge tone="info">You</Badge> : null} />
                          <StatusPill status={m.status} />
                        </div>
                        <p className="mt-2 text-xs text-muted">
                          {m.roles.map((r) => r.name).join(', ') || 'No role'}
                          {m.main_area ? ` · lands in ${areaLabel(options.data, m.main_area)}` : ''}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="hidden md:block">
                  <Table>
                    <thead>
                      <tr>
                        <Th>Person</Th>
                        <Th>Roles</Th>
                        <Th>Main area</Th>
                        <Th>Status</Th>
                        <Th>Last signed in</Th>
                        <Th className="text-right">
                          <span className="sr-only">Actions</span>
                        </Th>
                      </tr>
                    </thead>
                    <tbody className="stagger">
                      {rows.map((m) => (
                        <Tr key={m.id} className="cursor-pointer" onClick={() => show(m)}>
                          <Td>
                            <button type="button" className="text-left" onClick={(e) => (e.stopPropagation(), show(m))}>
                              <PersonCell name={m.name} email={m.email} extra={m.is_you ? <Badge tone="info">You</Badge> : null} />
                            </button>
                            {m.job_title ? <p className="mt-1 pl-11 text-xs text-muted">{m.job_title}</p> : null}
                          </Td>
                          <Td>
                            <div className="flex max-w-xs flex-wrap gap-1">
                              {m.roles.length ? (
                                m.roles.map((r) => (
                                  <Badge key={r.id} tone="primary">
                                    {r.name}
                                  </Badge>
                                ))
                              ) : (
                                <Badge tone="warning">No role</Badge>
                              )}
                            </div>
                          </Td>
                          <Td className="text-sm">{m.main_area ? areaLabel(options.data, m.main_area) : <span className="text-muted">First area</span>}</Td>
                          <Td>
                            <StatusPill status={m.status} />
                          </Td>
                          <Td className="text-sm text-muted">{m.last_login ? day(m.last_login) : 'Never'}</Td>
                          <Td className="text-right">
                            <RowMenu m={m} canEdit={canEdit} onOpen={() => show(m)} onAction={act(m)} />
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
                <LoadMore shown={rows.length} noun={rows.length === 1 ? 'person' : 'people'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
              </div>
            )}
          </TabsContent>
          <TabsContent value="invitations" className="pt-0">
            <Invitations canEdit={canEdit} onInvite={() => setInviting(true)} options={options.data} />
          </TabsContent>
        </Tabs>
      </Card>
      <DetailSheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)} title={open?.name ?? 'Staff member'} description="Roles decide what they can open; the main area is where they land.">
        {open ? <StaffPanel key={`${open.id}:${open.roles.map((r) => r.id).join()}:${open.main_area}:${open.status}`} m={open} options={options.data} canEdit={canEdit} onAction={act(open)} onSaved={setSnap} /> : null}
      </DetailSheet>
      <InviteDialog open={inviting} onOpenChange={setInviting} options={options.data} />
      <ConfirmDialog
        open={pending?.kind === 'suspend'}
        onOpenChange={(o) => !o && setPending(null)}
        title={`Suspend ${pending?.m.name ?? 'this person'}?`}
        body="Their staff access stops straight away. They keep their roles and their learner account, so reactivating gives the same access back."
        confirmLabel="Suspend access"
        loading={suspend.isPending}
        onConfirm={() => pending && suspend.mutate(pending.m.id, { onSuccess: (m) => (toast.success('Staff access suspended'), setSnap(m), setPending(null)), onError: err })}
      />
      <ConfirmDialog
        open={pending?.kind === 'reactivate'}
        onOpenChange={(o) => !o && setPending(null)}
        title={`Restore access for ${pending?.m.name ?? 'this person'}?`}
        body="They get their staff access back straight away, with the same roles."
        confirmLabel="Restore access"
        tone="primary"
        loading={reactivate.isPending}
        onConfirm={() => pending && reactivate.mutate(pending.m.id, { onSuccess: (m) => (toast.success('Staff access restored'), setSnap(m), setPending(null)), onError: err })}
      />
    </div>
  )
}
