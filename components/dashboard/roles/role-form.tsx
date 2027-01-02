"use client"

/**
 * @file components/dashboard/roles/role-form.tsx
 * @description Form component for creating and updating access control roles.
 * Compliant with React 19 useTransition, RTL-first layout, and next-intl.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  ShieldIcon,
  CheckSquare2Icon,
  SquareIcon,
  LayersIcon,
  SparklesIcon,
  AlertCircleIcon,
  XIcon,
  LockIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupTextarea } from "@/components/ui/input-group"
import { Progress } from "@/components/ui/progress"

import { createRole, updateRole } from "@/lib/actions/role"
import type { AppPermission, RoleRecord } from "@/lib/actions/role"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { PERMISSION_GROUPS } from "@/lib/actions/role/permission-groups"
import { cn } from "@/lib/utils"

const LOCKED_ADMIN_GROUP_IDS = new Set(["general_group", "roles_group"])

interface RoleFormProps {
  initialData?: RoleRecord | null
  roleId?: string | number
}

interface RoleInfoCardProps {
  name: string
  description: string
  isEditing: boolean
  isPending: boolean
  onNameChange: (value: string) => void
  onDescriptionChange: (value: string) => void
}

function RoleInfoCard({
  name,
  description,
  isEditing,
  isPending,
  onNameChange,
  onDescriptionChange,
}: RoleInfoCardProps) {
  const t = useTranslations("RolesManagement")

  return (
    <div className="rounded-3xl bg-background p-5">
      <div className="mb-4 flex items-center gap-2.5 border-b border-border/50 pb-3">
        <span className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-primary">
          <ShieldIcon className="size-4 shrink-0" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {t("ROLE_INFO_TITLE")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("ROLE_INFO_DESCRIPTION")}
          </p>
        </div>
      </div>

      <FieldGroup className="space-y-4">
        <Field>
          <FieldLabel htmlFor="role-name" className="text-xs">
            {t("ROLE_IDENTIFIER_LABEL")}{" "}
            <span className="text-destructive">*</span>
          </FieldLabel>
          <Input
            id="role-name"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder={t("ROLE_IDENTIFIER_PLACEHOLDER")}
            disabled={isPending || isEditing}
            className="h-9 rounded-full border-0 bg-muted/60 px-3.5 font-mono text-xs uppercase shadow-none focus-visible:ring-1 focus-visible:ring-border"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="role-description" className="text-xs">
            {t("ROLE_DESCRIPTION_LABEL")}
          </FieldLabel>
          <InputGroup className="rounded-2xl border-0 bg-muted/60 shadow-none">
            <InputGroupTextarea
              id="role-description"
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder={t("ROLE_DESCRIPTION_PLACEHOLDER")}
              rows={4}
              disabled={isPending}
              className="border-0 bg-transparent text-xs shadow-none focus-visible:ring-0"
            />
          </InputGroup>
        </Field>
      </FieldGroup>
    </div>
  )
}

interface RoleCoverageCardProps {
  selectedCount: number
  totalCount: number
}

function RoleCoverageCard({
  selectedCount,
  totalCount,
}: RoleCoverageCardProps) {
  const t = useTranslations("RolesManagement")
  const safeTotal = totalCount || 1
  const percentage = Math.round((selectedCount / safeTotal) * 100)

  return (
    <div className="rounded-3xl bg-background p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-border/50 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-primary">
            <SparklesIcon className="size-4 shrink-0" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {t("COVERAGE_SUMMARY_TITLE")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("COVERAGE_SUMMARY_DESCRIPTION")}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-muted/60 px-2.5 py-1 font-mono text-xs font-medium text-foreground tabular-nums">
          {selectedCount} / {totalCount}
        </span>
      </div>

      <div className="space-y-2">
        <Progress value={percentage} className="h-2 rounded-full" />
        <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
          <span>{t("COVERAGE_SUMMARY_TITLE")}</span>
          <span className="font-mono font-medium text-foreground">
            {percentage}%
          </span>
        </div>
      </div>
    </div>
  )
}

export function RoleForm({ initialData, roleId }: RoleFormProps) {
  const t = useTranslations("RolesManagement")
  const translateActionError = useActionErrorTranslator()
  const router = useRouter()

  const isEditing = Boolean(roleId || initialData)
  const isAdminRole =
    (initialData?.name?.trim().toLowerCase() ?? "") === "admin"

  const lockedPermissionKeys = React.useMemo(() => {
    if (!isAdminRole) return [] as AppPermission[]
    return PERMISSION_GROUPS.filter((g) =>
      LOCKED_ADMIN_GROUP_IDS.has(g.id)
    ).flatMap((g) => g.permissions.map((p) => p.key))
  }, [isAdminRole])

  const lockedPermissionSet = React.useMemo(
    () => new Set<string>(lockedPermissionKeys),
    [lockedPermissionKeys]
  )

  const [isPending, startTransition] = React.useTransition()
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const [name, setName] = React.useState(initialData?.name || "")
  const [description, setDescription] = React.useState(
    initialData?.description || ""
  )
  const [selectedPermissions, setSelectedPermissions] = React.useState<
    string[]
  >(() => {
    const initial = initialData?.permissions ?? []
    if (isAdminRole && lockedPermissionKeys.length > 0) {
      return Array.from(new Set([...initial, ...lockedPermissionKeys]))
    }
    return initial
  })

  const totalPossiblePermissions = React.useMemo(() => {
    return PERMISSION_GROUPS.reduce((acc, g) => acc + g.permissions.length, 0)
  }, [])

  const togglePermission = (perm: AppPermission) => {
    if (lockedPermissionSet.has(perm)) return

    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    )
  }

  const toggleGroupAll = (groupPermissions: AppPermission[]) => {
    const editablePermissions = groupPermissions.filter(
      (p) => !lockedPermissionSet.has(p)
    )
    if (editablePermissions.length === 0) return

    const isAllEditableSelected = editablePermissions.every((p) =>
      selectedPermissions.includes(p)
    )

    if (isAllEditableSelected) {
      setSelectedPermissions((prev) =>
        prev.filter(
          (permission) =>
            lockedPermissionSet.has(permission) ||
            !editablePermissions.some((gp) => gp === permission)
        )
      )
    } else {
      setSelectedPermissions((prev) =>
        Array.from(new Set([...prev, ...groupPermissions]))
      )
    }
  }

  const selectAllPermissions = () => {
    const all = PERMISSION_GROUPS.flatMap((g) =>
      g.permissions.map((p) => p.key)
    )
    setSelectedPermissions(all)
  }

  const clearAllPermissions = () => {
    setSelectedPermissions(lockedPermissionKeys)
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMessage(null)

    if (!name.trim()) {
      setErrorMessage(t("ROLE_IDENTIFIER_REQUIRED"))
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }

    const finalPermissions =
      lockedPermissionKeys.length > 0
        ? Array.from(new Set([...selectedPermissions, ...lockedPermissionKeys]))
        : selectedPermissions

    if (finalPermissions.length === 0) {
      setErrorMessage(t("SELECT_AT_LEAST_ONE_PERMISSION"))
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }

    startTransition(async () => {
      try {
        let res
        if (isEditing && roleId) {
          res = await updateRole({
            roleId: String(roleId),
            description: description.trim() || null,
            permissions: finalPermissions,
          })
        } else {
          res = await createRole({
            name: name.trim().toLowerCase(),
            description: description.trim() || null,
            permissions: finalPermissions,
          })
        }

        if (res.success) {
          toast.success(
            isEditing
              ? t("ROLE_UPDATED_SUCCESS")
              : t("ROLE_CREATED_SUCCESS", { name: res.data?.name ?? name })
          )
          router.push(APP_ROUTES.DASHBOARD.TEAM.ROLES)
          router.refresh()
        } else {
          const validationMessage =
            res.error === "VALIDATION_ERROR" && res.fieldErrors
              ? Object.values(res.fieldErrors)
                  .flat()
                  .map((error) => translateActionError(error))
                  .join(" ")
              : ""
          setErrorMessage(
            validationMessage ||
              (res.error
                ? translateActionError(res.error)
                : isEditing
                  ? t("FAILED_TO_UPDATE_ROLE")
                  : t("FAILED_TO_CREATE_ROLE"))
          )
          window.scrollTo({ top: 0, behavior: "smooth" })
        }
      } catch {
        setErrorMessage(t("UNEXPECTED_ERROR"))
        window.scrollTo({ top: 0, behavior: "smooth" })
      }
    })
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-3">
      {errorMessage && (
        <Alert
          variant="destructive"
          className="relative rounded-2xl border-0 bg-destructive/12 pe-9"
        >
          <AlertCircleIcon className="size-4 shrink-0" />
          <AlertTitle className="text-xs font-semibold">
            {t("ALERT_TITLE")}
          </AlertTitle>
          <AlertDescription className="text-xs text-destructive-foreground/90">
            {errorMessage}
          </AlertDescription>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="absolute inset-e-3 top-3 cursor-pointer rounded-full p-0.5 text-muted-foreground hover:bg-background/70 hover:text-foreground"
            aria-label={t("DISMISS_ALERT_SR")}
          >
            <XIcon className="size-4" />
            <span className="sr-only">{t("DISMISS_ALERT_SR")}</span>
          </button>
        </Alert>
      )}

      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-3 lg:items-start">
        <div className="order-1 flex min-w-0 flex-col gap-3 lg:col-span-2">
          <RoleInfoCard
            name={name}
            description={description}
            isEditing={isEditing}
            isPending={isPending}
            onNameChange={setName}
            onDescriptionChange={setDescription}
          />

          <div className="rounded-3xl bg-background p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-primary">
                  <LayersIcon className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    {t("MATRIX_TITLE")}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t("MATRIX_DESCRIPTION")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={selectAllPermissions}
                  className="h-8 cursor-pointer rounded-full bg-muted/60 px-3 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {t("SELECT_ALL")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearAllPermissions}
                  className="h-8 cursor-pointer rounded-full bg-muted/60 px-3 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {t("CLEAR_ALL")}
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {PERMISSION_GROUPS.map((group) => {
                const groupPermKeys = group.permissions.map((p) => p.key)
                const isGroupLocked =
                  isAdminRole && LOCKED_ADMIN_GROUP_IDS.has(group.id)
                const isGroupChecked = groupPermKeys.every((p) =>
                  selectedPermissions.includes(p)
                )

                return (
                  <div
                    key={group.id}
                    className="space-y-3 rounded-2xl bg-muted/40 p-4"
                  >
                    <div className="flex items-center justify-between border-b border-border/40 pb-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-foreground">
                          {t(`Permission_Groups.${group.id}`)}
                        </span>
                        {isGroupLocked && (
                          <LockIcon className="size-3.5 text-muted-foreground" />
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isGroupLocked}
                        onClick={() => toggleGroupAll(groupPermKeys)}
                        className="h-7 gap-1 rounded-full bg-background/80 px-2.5 text-[11px] text-muted-foreground hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isGroupChecked ? (
                          <CheckSquare2Icon className="size-3.5 text-primary" />
                        ) : (
                          <SquareIcon className="size-3.5" />
                        )}
                        {isGroupChecked
                          ? t("UNSELECT_GROUP")
                          : t("SELECT_GROUP")}
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {group.permissions.map((perm) => {
                        const isLocked = lockedPermissionSet.has(perm.key)
                        const isChecked =
                          isLocked || selectedPermissions.includes(perm.key)
                        return (
                          <label
                            key={perm.key}
                            className={cn(
                              "flex items-start gap-2.5 rounded-2xl p-3 transition-colors",
                              isLocked
                                ? "cursor-not-allowed bg-primary/10 opacity-80"
                                : isChecked
                                  ? "cursor-pointer bg-background"
                                  : "cursor-pointer bg-background/60 hover:bg-background"
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              disabled={isLocked}
                              onChange={() => togglePermission(perm.key)}
                              className="mt-0.5 rounded border-muted-foreground/30 accent-primary disabled:cursor-not-allowed"
                            />
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1">
                                <p className="text-xs leading-none font-semibold text-foreground">
                                  {t(`Permission_Groups.${perm.key}`)}
                                </p>
                                {isLocked && (
                                  <LockIcon className="size-3 text-muted-foreground" />
                                )}
                              </div>
                              <p className="text-[11px] leading-tight text-muted-foreground">
                                {t(`Permission_Groups.${perm.key}_desc`)}
                              </p>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <div className="order-2 flex min-w-0 flex-col gap-3 lg:sticky lg:top-20 lg:col-span-1">
          <RoleCoverageCard
            selectedCount={selectedPermissions.length}
            totalCount={totalPossiblePermissions}
          />

          <div className="rounded-3xl bg-background p-5">
            <div className="mb-4 border-b border-border/50 pb-3">
              <h2 className="text-sm font-semibold text-foreground">
                {t("ACTIONS_TITLE")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t("ACTIONS_DESCRIPTION")}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                disabled={isPending}
                className="h-9 w-full cursor-pointer rounded-full text-xs shadow-none"
              >
                {isPending ? (
                  <>
                    <Spinner className="me-2 size-4" />
                    {t("SAVING_BUTTON")}
                  </>
                ) : (
                  <>
                    {isEditing
                      ? t("UPDATE_ROLE_BUTTON")
                      : t("SAVE_ROLE_BUTTON")}
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="ghost"
                disabled={isPending}
                onClick={() => router.back()}
                className="h-9 w-full rounded-full bg-muted/60 text-xs hover:bg-muted"
              >
                {t("DISCARD_CHANGES_BUTTON")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </form>
  )
}