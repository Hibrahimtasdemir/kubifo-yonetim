/* eslint-disable @next/next/no-img-element */
"use client";

import {
  type FormEvent,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import {
  addExternalLessonResource,
  createLessonResourceUploadTicket,
  deleteLessonPreparationResource,
  finalizeLessonResourceUpload,
} from "@/app/siniflar/[id]/mufredat/[weekId]/ders-hazirligi/actions";
import {
  LESSON_PLAN_ACCEPT_ATTRIBUTE,
  LESSON_RESOURCE_ACCEPT_ATTRIBUTE,
  LESSON_RESOURCE_BUCKET,
  MAX_LESSON_RESOURCE_BYTES,
  formatLessonResourceSize,
  type LessonPreparationResourceView,
  type LessonResourceTopicTag,
  type LessonResourceType,
} from "@/lib/curriculum/lesson-preparation";
import { createClient } from "@/lib/supabase/client";
import ToastNotification from "@/components/ui/ToastNotification";

type LessonPreparationLabels = {
  lessonPlan: {
    title: string;
    description: string;
    empty: string;
    current: string;
    select: string;
    help: string;
    upload: string;
    replace: string;
    uploading: string;
    open: string;
    remove: string;
    removing: string;
    removeConfirm: string;
  };
  resources: {
    title: string;
    description: string;
    empty: string;
    fileTabTitle: string;
    fileTitle: string;
    fileTitlePlaceholder: string;
    fileInput: string;
    fileUsageNote: string;
    fileUsageNotePlaceholder: string;
    fileHelp: string;
    topicTag: string;
    upload: string;
    uploading: string;
    linkTabTitle: string;
    linkType: string;
    website: string;
    youtube: string;
    linkTitle: string;
    linkTitlePlaceholder: string;
    linkUrl: string;
    linkUrlPlaceholder: string;
    linkUsageNote: string;
    linkUsageNotePlaceholder: string;
    addLink: string;
    addingLink: string;
    open: string;
    delete: string;
    deleting: string;
    deleteConfirm: string;
  };
  toast: {
    successTitle: string;
    errorTitle: string;
    messages: Record<string, string>;
  };
  typeLabels: Record<LessonResourceType, string>;
  topicLabels: Record<LessonResourceTopicTag, string>;
};

type LessonPreparationFormProps = {
  classId: string;
  weekId: string;
  lessonPlan: LessonPreparationResourceView | null;
  resources: LessonPreparationResourceView[];
  labels: LessonPreparationLabels;
};

type ToastState = {
  id: number;
  type: "success" | "error";
  title: string;
  description: string;
};

function getYouTubeEmbedUrl(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    let videoId = "";

    if (url.hostname.toLowerCase() === "youtu.be") {
      videoId = url.pathname.slice(1).split("/")[0] ?? "";
    } else {
      videoId = url.searchParams.get("v") ?? "";

      if (!videoId && url.pathname.startsWith("/shorts/")) {
        videoId = url.pathname.split("/")[2] ?? "";
      }

      if (!videoId && url.pathname.startsWith("/embed/")) {
        videoId = url.pathname.split("/")[2] ?? "";
      }
    }

    return /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)
      ? `https://www.youtube-nocookie.com/embed/${videoId}`
      : null;
  } catch {
    return null;
  }
}

function ResourcePreview({
  resource,
}: {
  resource: LessonPreparationResourceView;
}) {
  if (resource.resourceType === "youtube") {
    const embedUrl = getYouTubeEmbedUrl(resource.externalUrl);

    return embedUrl ? (
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-black">
        <iframe
          src={embedUrl}
          title={resource.title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="aspect-video w-full"
        />
      </div>
    ) : null;
  }

  if (!resource.signedUrl) {
    return null;
  }

  if (resource.resourceType === "image") {
    return (
      <img
        src={resource.signedUrl}
        alt={resource.title}
        className="mt-4 max-h-72 w-full rounded-xl border border-slate-200 bg-slate-50 object-contain"
      />
    );
  }

  if (resource.resourceType === "video") {
    return (
      <video
        src={resource.signedUrl}
        controls
        preload="metadata"
        className="mt-4 max-h-80 w-full rounded-xl border border-slate-200 bg-black"
      />
    );
  }

  return null;
}

export default function LessonPreparationForm({
  classId,
  weekId,
  lessonPlan,
  resources,
  labels,
}: LessonPreparationFormProps) {
  const router = useRouter();
  const lessonPlanInputRef = useRef<HTMLInputElement | null>(null);
  const resourceFileInputRef = useRef<HTMLInputElement | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [isUploadingPlan, startPlanUploadTransition] = useTransition();
  const [isUploadingResource, startResourceUploadTransition] = useTransition();
  const [isAddingLink, startLinkTransition] = useTransition();
  const [deletingResourceId, setDeletingResourceId] = useState<string | null>(
    null,
  );

  function resolveMessage(code: string) {
    return labels.toast.messages[code] ?? labels.toast.messages.generic;
  }

  function showToast(
    type: "success" | "error",
    code: string,
    title =
      type === "success"
        ? labels.toast.successTitle
        : labels.toast.errorTitle,
  ) {
    setToast({
      id: Date.now(),
      type,
      title,
      description: resolveMessage(code),
    });
  }

  async function uploadFile({
    file,
    resourceCategory,
    topicTag,
    title,
    usageNote,
  }: {
    file: File;
    resourceCategory: "lesson_plan" | "supporting_resource";
    topicTag: LessonResourceTopicTag;
    title: string;
    usageNote: string;
  }) {
    const ticket = await createLessonResourceUploadTicket({
      classId,
      weekId,
      resourceCategory,
      fileName: file.name,
      mimeType: file.type,
      fileSizeBytes: file.size,
    });

    if (!ticket.ok) {
      showToast("error", ticket.code);
      return false;
    }

    const supabase = createClient();
    const uploadResponse = await supabase.storage
      .from(LESSON_RESOURCE_BUCKET)
      .uploadToSignedUrl(ticket.path, ticket.token, file, {
        contentType: ticket.contentType,
        upsert: false,
      });

    if (uploadResponse.error) {
      console.error("[Ders kaynağı tarayıcı yüklemesi başarısız]", {
        message: uploadResponse.error.message,
      });
      showToast("error", "storage-upload-failed");
      return false;
    }

    const finalizeResult = await finalizeLessonResourceUpload({
      classId,
      weekId,
      resourceCategory,
      topicTag,
      storagePath: ticket.path,
      title,
      usageNote,
      originalFileName: file.name,
      mimeType: ticket.contentType,
      fileSizeBytes: file.size,
    });

    if (!finalizeResult.ok) {
      showToast("error", finalizeResult.code);
      return false;
    }

    return true;
  }

  function handleLessonPlanUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const file = lessonPlanInputRef.current?.files?.[0];

    if (!file) {
      showToast("error", "file-required");
      return;
    }

    if (file.size > MAX_LESSON_RESOURCE_BYTES) {
      showToast("error", "invalid-file-size");
      return;
    }

    startPlanUploadTransition(async () => {
      try {
        const uploaded = await uploadFile({
          file,
          resourceCategory: "lesson_plan",
          topicTag: "general",
          title: file.name,
          usageNote: "",
        });

        if (!uploaded) {
          return;
        }

        form.reset();
        showToast("success", lessonPlan ? "plan-replaced" : "plan-added");
        router.refresh();
      } catch (error) {
        console.error("[Ders planı yükleme hatası]", error);
        showToast("error", "generic");
      }
    });
  }

  function handleResourceFileUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = resourceFileInputRef.current?.files?.[0];
    const title = String(formData.get("fileTitle") ?? "").trim();
    const usageNote = String(formData.get("fileUsageNote") ?? "").trim();
    const topicTag = String(formData.get("fileTopicTag") ?? "general");

    if (!file) {
      showToast("error", "file-required");
      return;
    }

    if (file.size > MAX_LESSON_RESOURCE_BYTES) {
      showToast("error", "invalid-file-size");
      return;
    }

    startResourceUploadTransition(async () => {
      try {
        const uploaded = await uploadFile({
          file,
          resourceCategory: "supporting_resource",
          topicTag: topicTag as LessonResourceTopicTag,
          title,
          usageNote,
        });

        if (!uploaded) {
          return;
        }

        form.reset();
        showToast("success", "file-added");
        router.refresh();
      } catch (error) {
        console.error("[Yardımcı kaynak yükleme hatası]", error);
        showToast("error", "generic");
      }
    });
  }

  function handleExternalLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);

    startLinkTransition(async () => {
      try {
        const result = await addExternalLessonResource({
          classId,
          weekId,
          resourceType: String(formData.get("resourceType") ?? "website"),
          topicTag: String(formData.get("linkTopicTag") ?? "general"),
          title: String(formData.get("linkTitle") ?? ""),
          url: String(formData.get("linkUrl") ?? ""),
          usageNote: String(formData.get("linkUsageNote") ?? ""),
        });

        if (!result.ok) {
          showToast("error", result.code);
          return;
        }

        form.reset();
        showToast("success", "link-added");
        router.refresh();
      } catch (error) {
        console.error("[Ders bağlantısı ekleme hatası]", error);
        showToast("error", "generic");
      }
    });
  }

  async function handleDelete(
    resource: LessonPreparationResourceView,
  ) {
    const confirmationText =
      resource.resourceCategory === "lesson_plan"
        ? labels.lessonPlan.removeConfirm
        : labels.resources.deleteConfirm;

    if (!window.confirm(confirmationText)) {
      return;
    }

    setDeletingResourceId(resource.id);

    try {
      const result = await deleteLessonPreparationResource({
        classId,
        weekId,
        resourceId: resource.id,
      });

      if (!result.ok) {
        showToast("error", result.code);
        return;
      }

      showToast(
        "success",
        resource.resourceCategory === "lesson_plan"
          ? "plan-removed"
          : "deleted",
      );
      router.refresh();
    } catch (error) {
      console.error("[Ders kaynağı silme hatası]", error);
      showToast("error", "generic");
    } finally {
      setDeletingResourceId(null);
    }
  }

  const lessonPlanSize = lessonPlan
    ? formatLessonResourceSize(lessonPlan.fileSizeBytes)
    : null;

  return (
    <div className="grid gap-6">
      {toast && (
        <ToastNotification
          key={toast.id}
          type={toast.type}
          title={toast.title}
          description={toast.description}
        />
      )}

      <section className="rounded-3xl border border-violet-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-xl font-black text-slate-950">
              {labels.lessonPlan.title}
            </h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
              {labels.lessonPlan.description}
            </p>
          </div>

          <span
            className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-black ${
              lessonPlan
                ? "border-emerald-200 bg-emerald-100 text-emerald-800"
                : "border-slate-200 bg-slate-100 text-slate-700"
            }`}
          >
            {lessonPlan ? labels.lessonPlan.current : labels.lessonPlan.empty}
          </span>
        </div>

        {lessonPlan && (
          <article className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="break-words font-black text-emerald-950">
                  {lessonPlan.title}
                </p>
                <p className="mt-1 break-all text-xs font-semibold text-emerald-800">
                  {[lessonPlan.originalFileName, lessonPlanSize]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>

              <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                {lessonPlan.signedUrl && (
                  <a
                    href={lessonPlan.signedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center justify-center rounded-xl bg-emerald-700 px-4 text-sm font-black text-white transition hover:bg-emerald-800"
                  >
                    {labels.lessonPlan.open}
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => handleDelete(lessonPlan)}
                  disabled={deletingResourceId === lessonPlan.id}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-black text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                >
                  {deletingResourceId === lessonPlan.id
                    ? labels.lessonPlan.removing
                    : labels.lessonPlan.remove}
                </button>
              </div>
            </div>
          </article>
        )}

        <form
          onSubmit={handleLessonPlanUpload}
          className="mt-5 rounded-2xl border border-dashed border-violet-300 bg-violet-50/60 p-4"
        >
          <label
            htmlFor="lesson-plan-file"
            className="block text-sm font-black text-violet-950"
          >
            {labels.lessonPlan.select}
          </label>
          <input
            ref={lessonPlanInputRef}
            id="lesson-plan-file"
            name="lessonPlanFile"
            type="file"
            required
            accept={LESSON_PLAN_ACCEPT_ATTRIBUTE}
            className="mt-3 block w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm font-semibold file:mr-3 file:rounded-lg file:border-0 file:bg-violet-700 file:px-3 file:py-2 file:font-black file:text-white"
          />
          <p className="mt-2 text-xs font-semibold leading-5 text-violet-700">
            {labels.lessonPlan.help}
          </p>
          <button
            type="submit"
            disabled={isUploadingPlan}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-violet-700 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {isUploadingPlan
              ? labels.lessonPlan.uploading
              : lessonPlan
                ? labels.lessonPlan.replace
                : labels.lessonPlan.upload}
          </button>
        </form>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div>
          <h2 className="text-xl font-black text-slate-950">
            {labels.resources.title}
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
            {labels.resources.description}
          </p>
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          <form
            onSubmit={handleResourceFileUpload}
            className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
          >
            <h3 className="font-black text-slate-950">
              {labels.resources.fileTabTitle}
            </h3>

            <div className="mt-4 grid gap-4">
              <div>
                <label
                  htmlFor="support-file-title"
                  className="block text-sm font-black text-slate-700"
                >
                  {labels.resources.fileTitle}
                </label>
                <input
                  id="support-file-title"
                  name="fileTitle"
                  type="text"
                  maxLength={200}
                  placeholder={labels.resources.fileTitlePlaceholder}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                />
              </div>

              <div>
                <label
                  htmlFor="support-file-input"
                  className="block text-sm font-black text-slate-700"
                >
                  {labels.resources.fileInput}
                </label>
                <input
                  ref={resourceFileInputRef}
                  id="support-file-input"
                  name="file"
                  type="file"
                  required
                  accept={LESSON_RESOURCE_ACCEPT_ATTRIBUTE}
                  className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold file:mr-3 file:rounded-lg file:border-0 file:bg-[#264253] file:px-3 file:py-2 file:font-black file:text-white"
                />
                <p className="mt-2 text-xs font-semibold leading-5 text-slate-500">
                  {labels.resources.fileHelp}
                </p>
              </div>

              <div>
                <label
                  htmlFor="support-file-topic"
                  className="block text-sm font-black text-slate-700"
                >
                  {labels.resources.topicTag}
                </label>
                <select
                  id="support-file-topic"
                  name="fileTopicTag"
                  defaultValue="general"
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                >
                  {Object.entries(labels.topicLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="support-file-note"
                  className="block text-sm font-black text-slate-700"
                >
                  {labels.resources.fileUsageNote}
                </label>
                <textarea
                  id="support-file-note"
                  name="fileUsageNote"
                  maxLength={1500}
                  rows={3}
                  placeholder={labels.resources.fileUsageNotePlaceholder}
                  className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold leading-6 outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                />
              </div>

              <button
                type="submit"
                disabled={isUploadingResource}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUploadingResource
                  ? labels.resources.uploading
                  : labels.resources.upload}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleExternalLink}
            className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
          >
            <h3 className="font-black text-slate-950">
              {labels.resources.linkTabTitle}
            </h3>

            <div className="mt-4 grid gap-4">
              <div>
                <label
                  htmlFor="support-link-type"
                  className="block text-sm font-black text-slate-700"
                >
                  {labels.resources.linkType}
                </label>
                <select
                  id="support-link-type"
                  name="resourceType"
                  defaultValue="website"
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                >
                  <option value="website">{labels.resources.website}</option>
                  <option value="youtube">{labels.resources.youtube}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="support-link-title"
                  className="block text-sm font-black text-slate-700"
                >
                  {labels.resources.linkTitle}
                </label>
                <input
                  id="support-link-title"
                  name="linkTitle"
                  type="text"
                  required
                  maxLength={200}
                  placeholder={labels.resources.linkTitlePlaceholder}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                />
              </div>

              <div>
                <label
                  htmlFor="support-link-url"
                  className="block text-sm font-black text-slate-700"
                >
                  {labels.resources.linkUrl}
                </label>
                <input
                  id="support-link-url"
                  name="linkUrl"
                  type="url"
                  required
                  maxLength={2000}
                  placeholder={labels.resources.linkUrlPlaceholder}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                />
              </div>

              <div>
                <label
                  htmlFor="support-link-topic"
                  className="block text-sm font-black text-slate-700"
                >
                  {labels.resources.topicTag}
                </label>
                <select
                  id="support-link-topic"
                  name="linkTopicTag"
                  defaultValue="general"
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                >
                  {Object.entries(labels.topicLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="support-link-note"
                  className="block text-sm font-black text-slate-700"
                >
                  {labels.resources.linkUsageNote}
                </label>
                <textarea
                  id="support-link-note"
                  name="linkUsageNote"
                  maxLength={1500}
                  rows={3}
                  placeholder={labels.resources.linkUsageNotePlaceholder}
                  className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold leading-6 outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                />
              </div>

              <button
                type="submit"
                disabled={isAddingLink}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-3 text-sm font-black text-white transition hover:bg-[#1d3441] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isAddingLink
                  ? labels.resources.addingLink
                  : labels.resources.addLink}
              </button>
            </div>
          </form>
        </div>

        <div className="mt-6">
          {resources.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-semibold leading-6 text-slate-500">
              {labels.resources.empty}
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {resources.map((resource) => {
                const targetUrl = resource.externalUrl ?? resource.signedUrl;
                const fileSize = formatLessonResourceSize(
                  resource.fileSizeBytes,
                );

                return (
                  <article
                    key={resource.id}
                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap gap-2">
                          <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-700">
                            {labels.typeLabels[resource.resourceType]}
                          </span>
                          <span className="inline-flex rounded-full bg-violet-100 px-3 py-1 text-xs font-black text-violet-800">
                            {labels.topicLabels[resource.topicTag]}
                          </span>
                        </div>
                        <h3 className="mt-3 break-words font-black text-slate-950">
                          {resource.title}
                        </h3>
                        {(resource.originalFileName || fileSize) && (
                          <p className="mt-1 break-all text-xs font-semibold text-slate-500">
                            {[resource.originalFileName, fileSize]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDelete(resource)}
                        disabled={deletingResourceId === resource.id}
                        className="shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-black text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                      >
                        {deletingResourceId === resource.id
                          ? labels.resources.deleting
                          : labels.resources.delete}
                      </button>
                    </div>

                    {resource.usageNote && (
                      <p className="mt-3 whitespace-pre-line text-sm font-semibold leading-6 text-slate-600">
                        {resource.usageNote}
                      </p>
                    )}

                    <ResourcePreview resource={resource} />

                    {targetUrl && (
                      <a
                        href={targetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-4 py-2 text-sm font-black text-[#264253] transition hover:bg-[#dfecef]"
                      >
                        {labels.resources.open}
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
