# Innovare Elevate — Interactive Training Implementation Plan

Prepared for Sanal Kumar M. on 5 December 2026.

This is an implementation blueprint for modifying your existing application. Its repository, database, authentication, and hosting configuration have not been inspected. Claude Code must inspect them before choosing libraries or changing code. Use the product name configured in the repository; this document follows your latest spelling, “Innovare Elevate,” and does not request a global brand rename.

## 1. Intended result

An administrator creates a training subject, sections, and subsections; adds descriptions, scripts, screenshots, reference material, and optional Guideflow links; and saves a generation-ready version. Background workers automatically produce the instructor clips, scene graphics, captions, and assembled lesson. Learners enter the training studio, navigate the syllabus on the left, and watch and interact on the right.

Routine content changes must require neither application deployment nor manual downloading and re-uploading of generated HeyGen media. New animation types or application features can still require code deployment. New Guideflow captures, unsupported exports, inaccurate source material, and failed jobs can still require attention. Generation is asynchronous; automatic does not mean instantaneous or guaranteed error-free.

The central application-owned object is a lesson manifest: a validated description of media, scenes, timings, practice links, and interaction checkpoints. The database owns progress and publication. HeyGen produces the presenter; Remotion composes visuals; Guideflow supplies the interactive practice experience.

## 2. Content structure and user journeys

### Content hierarchy

| Level | Compliance example | Product example |
| --- | --- | --- |
| Category | Compliance | Product |
| Training subject | HIPAA | Delegation Oversight |
| Section | Privacy practices | Corrective Action Plans |
| Subsection / lesson | Handling a disclosure | Create and assign a CAP |
| Material blocks | Script, reference document, scenario, quiz | Script, screenshots, instructor clip, walkthrough, quiz |

Treat a subsection as the playable lesson in the initial implementation. Do not create redundant course and subject entities unless the existing product needs multiple courses per subject. Preserve existing subject IDs and links through migrations. The catalog can include FWA, IT Security, POSH, Appeals and Grievances, PQI, Internal Audit, and External Audit without giving each a separate technical implementation.

### Learner journey

1. Log in through the existing authentication system.
2. Select Compliance or Product, then an assigned training subject.
3. Enter the training studio. The left syllabus displays expandable sections, lessons, completion, and the active lesson.
4. Watch the right-side presentation, with instructor, graphics, transcript, captions, playback controls, and references.
5. At a checkpoint, the presentation pauses for a knowledge check or practice activity.
6. Complete the activity, receive feedback, and continue from the saved position.
7. Finish the required watch, quiz, and practice criteria. Progress is saved for the specific published lesson version.

On narrow screens, convert the syllabus into a drawer and place the instructor in a compact panel. Preserve readable product screens instead of permanently reserving half the screen for the avatar.

### Administrator journey

1. Add or select a category and training subject.
2. Add, reorder, duplicate, archive, or restore sections and subsections.
3. Enter objectives, description, narration, language, and estimated duration.
4. Upload approved material and screenshots. Optionally add an accessible source video and a Guideflow share/embed link.
5. Apply default instructor, voice, visual theme, and lesson format.
6. Choose generation on “Save and generate” or generation-ready save. Ordinary autosave should not trigger paid jobs for each keystroke.
7. See generation status, preview the result, and optionally edit scenes or checkpoint placement.
8. Publish manually or enable automatic publication after validation. Automatic publication is supported; manual review is an optional policy setting.

### Lesson builder panels

| Panel | Fields and actions |
| --- | --- |
| Overview | Subject, section, lesson title, objectives, description, language, prerequisites |
| Script | Exact narration, paragraphs/scene boundaries, pronunciation notes, preserve-script toggle |
| Materials | Screenshots with descriptions; videos; source references; asset ordering |
| Practice | Guideflow link, access check, practice instructions, completion policy |
| Presentation | Instructor/voice, layout preset, brand theme, caption settings |
| Interactions | Questions, feedback, pass criteria, required checkpoints, optional branching |
| Preview | Scene preview, viewport preview, target area editor, transcript and timing |
| Generation | Job stages, errors, retry, cancel, output version, publish status |

## 3. Responsibilities and integration boundaries

| Component | Owns | Does not independently provide |
| --- | --- | --- |
| Elevate backend | Hierarchy, access, jobs, versions, publication, progress, credentials | Product knowledge absent from source material |
| AI scene planner | Structured scene proposals using supplied sources | Unrestricted execution or authority to invent product behavior |
| HeyGen adapter | Script-to-presenter requests, provider IDs, status checks, media retrieval | Learning completion logic or clickable product simulation |
| Remotion library and worker | Timed layouts, zoom, pan, highlight, transitions, video export | Automatic knowledge of which product field matters |
| Guideflow embed | Provider-hosted clickable walkthrough | A confirmed automatic video export API or unrestricted external step control |
| Learning studio controller | Player, pauses, quizzes, practice panels, navigation, resume | An MP4 that retains interactive application state |
| Object storage | Original materials, generated media, captions, thumbnails | Course relationships or access decisions by itself |

Use direct backend APIs for production provider calls. MCP can help development, but the hosted application must not depend on a developer's Claude Code session remaining open.

Remotion is integrated as code packages, not assumed to be an external service with its own generic REST API. Your backend exposes the render-job API to the frontend and invokes a rendering worker. Your “learning studio” is your application screen; it is distinct from the developer-oriented Remotion Studio.

## 4. Proposed architecture

```mermaid
flowchart TD
  A["Training admin"] --> B["Application API and database"]
  B --> C["Durable job queue"]
  C --> D["Generation worker"]
  D --> E["HeyGen API"]
  D --> F["Remotion renderer"]
  E --> G["Media storage"]
  F --> G
  B --> H["Learning studio"]
  G --> H
  I["Guideflow embed"] --> H
  I --> J["Practice event receiver"]
  J --> B
```

This diagram shows component relationships. In execution, Remotion waits until the required HeyGen clips have been copied into storage and their timings resolved. The Guideflow player loads in a separate application panel; it is not rendered as an interactive iframe inside the MP4.

Reuse the existing frontend, backend, authentication, and database. If the application is React-based, use Remotion Player for scene previews and optionally dynamic learner presentation. If it is not React-based, introduce a contained React player module or initially play rendered MP4s in the existing frontend. Run the Remotion renderer as a Node.js worker even if the main backend is written in another language.

Example Azure deployment: existing web application; database already in use; durable queue; a container worker capable of running Node.js and headless Chromium; Blob Storage for media; secret management for API credentials. Select actual services after inspecting the current hosting setup. Do not move PostgreSQL to MongoDB, or the reverse, merely for this integration.

## 5. Generation workflow and recovery

1. **Snapshot:** Create an immutable lesson revision with its script, assets, instructor settings, theme version, and generation policy.
2. **Validate input:** Check required narration, accessible assets, supported formats, source references, Guideflow link syntax, and maximum lesson sizes.
3. **Plan scenes:** Generate a schema-validated scene plan from the script and material. Use trusted template IDs. Preserve supplied narration unless rewriting was explicitly enabled.
4. **Validate evidence:** Ensure every product screenshot and diagram reference exists. If a zoom target is unknown, use a full-screen scene rather than inventing a field location.
5. **Request presenter clips:** Generate by logical scene or a short group of scenes to make targeted regeneration possible. Reuse identical clips by content hash when allowed.
6. **Receive completion:** Record callbacks durably and reconcile provider status. Poll on a bounded schedule when callbacks are unavailable or delayed.
7. **Copy media:** Copy provider outputs to application storage before their temporary URLs expire. Store storage keys, checksums, duration, and provider IDs.
8. **Resolve timing:** Probe actual duration and use returned caption timing where available. Convert all scene boundaries to the selected frame rate with a documented rounding rule.
9. **Render:** Remotion consumes a resolved scene plan containing accessible media locations and validated visual effects. It generates scene/final media and thumbnails.
10. **Validate output:** Confirm required assets, audio presence, valid duration, caption bounds, readable layouts, and resolvable interaction checkpoints.
11. **Publish:** Atomically point the lesson to the new playable revision when its publication policy is satisfied. Learners continue to see the previous working revision until then.
12. **Maintain:** Retry failed stages within bounded limits, expose actionable errors, and retain enough information to reconcile interrupted jobs.

Suggested visible stages: Queued, Preparing scenes, Generating instructor, Preparing media, Rendering lesson, Validating, Ready, Published, Failed, Canceled. Use separate generation status and publication status so a published lesson can have a replacement revision in progress.

Use an outbox or equivalent durable enqueue mechanism so a saved revision is not lost between database commit and queue submission. Enforce a unique generation key covering revision and generation settings. Workers need leases or locking so duplicate queue deliveries do not submit duplicate paid jobs.

Store remote request identifiers immediately. If a provider submission times out after possible acceptance, reconcile instead of blindly submitting again. Do not assume a provider supports idempotency unless verified for the selected endpoint. Callbacks and polling must converge on the same state transitions. A late result from an obsolete revision can be stored but cannot replace a newer publication.

Cancellation is best effort for remote generation. Preserve already-incurred usage. Set per-lesson duration limits, generation budgets, concurrency limits, and retry caps. These are operating controls for predictable spending; they should not appear as unexplained technical settings in the learner experience.

## 6. HeyGen integration

Set up a server-side provider adapter. The documentation inspected supports script-based avatar requests and asynchronous completion; it currently describes POST /v3/videos with type avatar. Claude Code must recheck the current contract and selected account's eligible avatars/engines before writing the integration. Do not copy legacy v2 snippets uncritically. [H1]

Store instructor profiles containing provider, avatar/look ID, voice ID, supported engine, language, and default appearance. Reuse the instructor identity across lessons. Generating a speaking clip does not require creating a new avatar identity every time.

Use script-based avatar generation when exact wording matters. An unconstrained video-agent prompt can rewrite narration or choose unrelated scenes. Pin the supplied script and instructor instead of asking an agent to decide everything.

Use the audio already present in the HeyGen clip as the narration source. If the final layout hides the instructor for a graphic-only interval, preserve the same narration track. Do not generate a second independent narration and attempt to synchronize two different performances.

A framed presenter panel is the simplest initial layout. Transparent-background output is an optional capability to verify for the chosen avatar, engine, format, and playback path; keep the panel fallback. Do not promise all avatar modes support the same transparency behavior.

Credentials remain on the server. Verify callbacks according to the actual provider contract. If cryptographic authentication is unavailable for the selected callback type, use an application-controlled unguessable callback correlation token and confirm final status with the authenticated provider API before publication. Never trust an arbitrary callback media URL as authority to publish or download from internal networks.

## 7. Remotion scene system and zoom

Build reusable components: Title, InstructorWithScreenshot, ScreenshotFocus, ProcessSteps, Comparison, KeyTakeaway, Scenario, and Recap. The planner selects templates and supplies data. It should not generate and execute arbitrary React code for each training. New templates can be developed and deployed separately.

Use the same composition and resolved scene data for admin preview and render output. Remotion Player supports runtime composition playback; input props parameterize the composition; the renderer produces video files. [R1–R3]

### Focus effects

Each screenshot or source video must have dimensions. Store focus regions as normalized x, y, width, and height in the untransformed source coordinate system. A focus effect also needs scene-local start and end times, target scale, easing, and a label.

Transform the source and its attached highlights together, accounting for letterboxing and the visible viewport. Clamp the crop to valid source bounds. Keep captions, learner controls, and the instructor panel outside that transformed source layer. Test several aspect ratios so highlights stay aligned.

The initial system can obtain focus targets from admin annotations. Add an AI vision proposal later, with validation and confidence checks. If the model cannot locate a target, render full screen or flag that scene for optional correction. An MP4's pixels do not retain DOM selectors or button identities. If pointer movement data is available from an authorized capture pipeline, use it; do not assume Guideflow exposes it.

Fine timing should be anchored to the narration segment or actual caption boundary. Avoid approximating every spoken phrase from word count. For visuals without detailed timing, synchronize at scene boundaries and use conservative full-scene effects.

## 8. Guideflow integration: supported path and optional export

### Supported initial path

Accept a Guideflow URL in the admin form. Parse and validate it against supported provider hosts and link formats. Store the canonical provider reference, then construct a controlled iframe using the documented embed mechanism. Do not execute arbitrary pasted embed scripts or blindly replace URL paths without checking the format. If importing embed code, extract only the allowlisted iframe source and discard other markup. [G1]

Confirm the flow is accessible to intended learners. The documented public sharing method enables public access; logging into Elevate does not itself make a public Guideflow private. Use suitable provider access controls for confidential material and show a clear access error if the provider blocks the embed.

Guideflow event hooks include slide-viewed and completed, and a workspace flow listing is documented. Those are event and listing capabilities; they do not establish an export API or browser control SDK. [G2]

### Video input path

Guideflow documents exporting video through its Share interface. A public share link is not a confirmed video download endpoint. An unattended video-export API was not verified during this research. [G3]

Model Guideflow assets using explicit capabilities: embedAvailable, videoAssetAvailable, eventsAvailable, and exportAutomationVerified. Embedding must work even when no video is available. For the initial pipeline, Remotion can use your uploaded screenshots while Guideflow remains the practice activity. An optional previously exported Guideflow video can be uploaded or provided through an accessible approved media URL.

If Guideflow confirms an export API for your plan, add it behind a separate adapter and integration test. Record its exact endpoint, authorization, export job lifecycle, supported formats, completion mechanism, download expiry, and commercial limits. Until then, expose “interactive walkthrough attached” instead of claiming “video imported.” Do not build production around undocumented scraping.

### Practice completion and synchronization

Create an application-owned practice attempt before opening the embed. Associate the provider session with that attempt only through a documented, verified mechanism, such as a supported opaque custom variable returned by the provider. Do not assume every event includes your learner ID or that a shared flowId is sufficient to identify a learner.

Persist hook payloads with deduplication, ordering tolerance, and verification supported by the provider. If authenticated learner/session correlation cannot be established, offer an explicitly labeled self-confirmed practice completion mode and a separate knowledge check. Do not silently treat anonymous guide completion as verified learner completion.

Backend event hooks are suitable for progress updates after correlation. They are not evidence of frame-accurate playback control. Do not promise that Remotion can remotely advance, inspect, or zoom individual controls inside a cross-origin Guideflow iframe. Any step-synchronized presenter behavior requires a documented frontend messaging/control interface, origin checks, and a separate proof of capability.

Published Guideflow embeds can change as the provider demo is edited. Store the provider reference and the last validated date; show authors that an external demo is live content. For training that requires frozen versions, use a supported immutable provider copy/version or retain approved static materials and exported media. Do not claim an internal version snapshot freezes an external live embed.

## 9. Interactive lesson behavior

Keep interaction state outside the MP4 and outside the Remotion composition's frame rendering. A controller in the learning application coordinates player position and lesson activities.

Supported activity types: one-question knowledge check, multi-question quiz, click-the-target exercise on an application-owned screenshot, Guideflow practice, reflection question, and branching to an existing lesson/scene. Prioritize quiz and Guideflow practice before adding branches.

For each checkpoint, store a stable ID, scene ID, scene-local offset, activity type, activity reference, required flag, and completion rule. Resolve its absolute time after generation. On playback, detect crossing a checkpoint even when a player jumps forward. Prevent the same checkpoint from opening repeatedly once completed for that attempt. Define replay and seek rules explicitly.

For example, “Create a CAP” can contain an introduction, a screenshot focus on the CAP owner field, an assignment process animation, a question about ownership, Guideflow practice, and a recap. After each quiz or practice activity, resume the same saved timeline position with the expected audio state.

Quizzes are real UI overlays or panels. Exported video can display a visual prompt but cannot evaluate answers or save progress. Keep correct answers and scoring logic on the server; do not include them in the learner manifest.

Completion criteria can require watched ranges, passed questions, and a practice attempt. Do not infer learning from playback reaching the last frame alone. Store watched intervals and checkpoint results with reasonable server validation; recognize that web playback telemetry is not proof of attention or mastery.

Provide captions, transcript, keyboard navigation, visible focus, reduced-motion support, replay, speed controls, and readable zoom limits. Use explicit “Start lesson” interaction to satisfy browser audio playback rules. Keep motion and narration synchronized when pausing, seeking, changing lessons, or buffering.

## 10. Persistence model

| Entity | Key data |
| --- | --- |
| Category | ID, title, order, active state |
| TrainingSubject | ID, categoryId, name, description, assignment/audience rules |
| Section | ID, subjectId, title, order |
| Lesson | ID, sectionId, title, order, publishedRevisionId |
| LessonRevision | ID, lessonId, revision number, frozen inputs, settings, manifest, status |
| Asset | ID, owner/scope, media type, storage key/provider reference, dimensions, checksum |
| Scene | Stable ID, revisionId, template, script segment, visual assets, target regions |
| InstructorProfile | HeyGen avatar/look, voice, engine, language, display settings |
| GenerationJob | Revision, generation key, stage, remote IDs, attempts, error, lease |
| Artifact | Revision/scene, storage key, duration, fps, caption/thumbnail reference |
| Interaction | Stable ID, activity definition, checkpoint timing, required policy |
| QuizAnswerKey | Restricted correct answers, scoring and explanations |
| Enrollment | Learner, subject, assignment and due dates if already supported |
| LessonAttempt | Learner, revision, position, watched ranges, checkpoint states |
| PracticeAttempt | Learner attempt, flow reference, correlation token/session, evidence mode |
| ProviderEvent | Provider, delivery/dedup key, raw payload reference, validation and handling status |
| PublicationEvent | Revision, actor or automation identity, time, validation result |

Use database indexes and constraints appropriate to the existing datastore. Media bytes live in object storage. Store durable storage keys rather than expiring URLs; resolve authorized media URLs at playback and render time. Every artifact and job must be bound to the relevant organization/scope if the app is multi-tenant.

### Example internal lesson manifest

This is a proposed application contract, not HeyGen or Guideflow request syntax. Asset IDs resolve to authorized media separately. Detailed narration and timings are abbreviated.

```json
{
  "schemaVersion": 1,
  "lessonId": "cap-create",
  "revisionId": "cap-create-r3",
  "title": "Create and assign a CAP",
  "fps": 30,
  "playback": {"artifactId": "lesson-mp4-r3"},
  "scenes": [
    {
      "id": "assign-owner",
      "template": "screenshot-focus",
      "startFrame": 0,
      "durationFrames": 360,
      "presenterArtifactId": "presenter-assign-owner-r3",
      "visualAssetId": "cap-form-screen",
      "focus": {
        "sourceRect": {"x": 0.55, "y": 0.30, "width": 0.25, "height": 0.12},
        "fromFrame": 90,
        "toFrame": 270,
        "scale": 1.6
      }
    }
  ],
  "checkpoints": [
    {
      "id": "owner-question",
      "sceneId": "assign-owner",
      "offsetFrame": 330,
      "type": "quiz",
      "activityId": "cap-owner-q1",
      "required": true
    }
  ],
  "practice": {
    "provider": "guideflow",
    "flowRef": "stored-guideflow-reference",
    "completionMode": "self-confirmed-with-quiz"
  }
}
```

The learner DTO contains neither answer keys nor secrets nor the full authoring notes. Rectangle validation requires nonnegative coordinates, positive sizes, and x + width and y + height no greater than one. Timing validation requires all focus ranges and checkpoints to fit their scene.

## 11. Proposed application API surface

These are application-owned routes to adapt to the existing routing conventions, not vendor endpoints.

| Route | Behavior |
| --- | --- |
| GET /api/training/catalog | Return subjects visible to the current learner |
| POST /api/admin/training/subjects | Create a subject |
| POST /api/admin/training/sections | Create a section |
| POST /api/admin/training/lessons | Create a lesson |
| POST /api/admin/training/lessons/:id/revisions | Snapshot generation-ready inputs |
| POST /api/admin/training/revisions/:id/generate | Idempotently enqueue, return 202 and job ID |
| GET /api/admin/training/jobs/:id | Return generation stage and actionable status |
| POST /api/admin/training/jobs/:id/retry | Retry eligible failed work without duplicating completed paid steps |
| POST /api/admin/training/revisions/:id/publish | Publish a validated ready revision |
| POST /api/admin/training/assets/uploads | Authorize uploads using existing storage conventions |
| POST /api/admin/training/guideflow/validate | Validate known share/embed formats and access capability |
| GET /api/training/lessons/:id/playback | Return authorized published manifest and media access |
| POST /api/training/attempts | Create an attempt pinned to a revision |
| PATCH /api/training/attempts/:id/progress | Save validated playback progress |
| POST /api/training/attempts/:id/answers | Grade an activity server-side |
| POST /api/training/attempts/:id/practice | Start or explicitly self-confirm practice |
| POST /api/integrations/heygen/events | Persist/reconcile authenticated provider events |
| POST /api/integrations/guideflow/events | Persist correlated supported practice events |

Enforce learner/author/admin authorization in the backend, not only by hiding UI. Use existing CSRF/session conventions. Upload and media-fetch paths need file type/size checks, object ownership checks, network destination validation, and restricted render access. Never allow arbitrary links to reach private network addresses through a worker.

## 12. Incremental regeneration

| Change | Expected work |
| --- | --- |
| Narration changed in one scene | New presenter clip and downstream render for that scene; update resolved timing |
| Screenshot or focus rectangle changed | Reuse presenter and rerender visuals |
| Avatar or voice changed | Regenerate affected presenter clips and downstream renders |
| Theme changed | Reuse presenter; rerender presentation |
| Quiz wording changed | Update interaction revision without paid presenter generation unless spoken narration also changes |
| Guideflow link changed | Revalidate practice and publication dependency; no presenter generation unless narration changed |
| New template introduced | Deploy code, then generate content using that template |

Track separate hashes for narration, presenter settings, visual settings, activity content, and the full revision. Preserve stable scene and activity IDs where meaning is unchanged. Old attempts stay associated with the version used; define whether new training versions require reassignment instead of erasing completion.

## 13. Delivery milestones

| Milestone | Deliverable | Exit evidence |
| --- | --- | --- |
| 0. Discovery | Current architecture map and provider capability matrix | Existing flows, stack, migration, credentials setup and unsupported features documented |
| 1. Content foundation | Category/subject/section/lesson authoring and versioning | Existing training still works; admin can create/reorder/save a draft |
| 2. Studio shell | Syllabus, watch/practice/quiz modes and resume | One fixture lesson can be completed and resumed |
| 3. Generation infrastructure | Durable jobs, storage, adapters and status UI | Restarted worker resumes; duplicate job does not duplicate paid submission |
| 4. HeyGen | One real instructor scene generated and stored | Clip plays from application storage; callback/poll recovery verified |
| 5. Remotion | Templates, screenshots, focus effects and render | Preview/output alignment and narration synchronization demonstrated |
| 6. Guideflow | Embed, access feedback, optional correlated hooks | Clickable practice works; unsupported export is honestly represented |
| 7. End-to-end pilot | CAP lesson plus a compliance lesson | Full author-to-learner flow and targeted regeneration verified |
| 8. Production operation | Monitoring, backups, budgets and runbook | Failed jobs recover; publication rollback and access checks demonstrated |

Do not assign a fixed delivery date before inspecting the current repository, team availability, provider quotas, and deployment environment. Prove one end-to-end lesson before scaling to every subject or adding fine-grained Guideflow synchronization.

## 14. Verification and acceptance

Essential behavior tests should cover generation idempotency; duplicate/out-of-order callbacks; worker restart after remote submission; expired provider downloads; unauthorized asset access; revision publication races; and answer-key exclusion from learner responses.

Playback tests should cover pausing all media, seeking across required checkpoints, resuming a lesson, switching lessons, keyboard use, and completion criteria. Guideflow tests should cover invalid links, blocked access, unknown learner correlation, duplicate events, and the self-confirmed fallback. Render checks should include long headings, different screenshot aspect ratios, focus alignment, caption boundaries, and absent optional instructor transparency.

Run paid-provider integration tests only for a small explicitly configured pilot, not on every automated test run. Provide mock adapters for development, visibly labeled in admin tools and never presented as successful real generation. Use a feature flag and retain existing playback while migration is in progress.

The system is accepted when an admin can create a section and lesson, submit script and screenshots with a Guideflow link, trigger one background generation, and see the lesson automatically become playable after validation. A learner can watch, answer, practice, resume, and complete it. A subsequent screenshot-only edit reuses the presenter, and failed replacement generation leaves the old lesson available.

## 15. Quality decisions and immediate next step

Start with a consistent instructor, 6–8 tested visual components, short scenes, readable screenshots, conservative zoom, exact supplied scripts, captions, and explicit checkpoints. Add AI-generated target proposals and complex branching only after the basic workflow is reliable. For compliance material, preserve source references and author-supplied wording; the scene planner is not the authority for current legal requirements.

Give Claude Code the companion prompt pack in order. Begin with repository discovery and a working fixture lesson. Do not ask it to implement the entire integration in a single unbounded prompt, invent missing vendor capabilities, or rewrite the application stack.

## 16. Official references and verification limits

Vendor documentation was checked on 5 December 2026. The architecture, entities, API routes, manifest, and milestones above are proposed application design. Provider schemas and plan entitlements must be checked again during implementation. No vendor support representative was contacted, and no paid generation or authenticated integration test was performed for this plan.

- [H1: HeyGen script-based avatar generation](https://developers.heygen.com/docs/generate-avatar-video) — presenter generation and asynchronous completion/media lifecycle.
- [R1: Remotion Player](https://www.remotion.dev/docs/player) — embedded runtime presentation and previews.
- [R2: Remotion input props](https://www.remotion.dev/docs/passing-props) — data-driven compositions.
- [R3: Remotion renderer](https://www.remotion.dev/docs/renderer/render-media) — programmatic rendering.
- [G1: Guideflow embedding](https://docs.guideflow.com/help/sharing-guideflow/embed-your-guideflow) — iframe sharing and documented public-access setup.
- [G2: Guideflow hooks](https://docs.guideflow.com/help/integrations/resthook-integration) — event hooks and flow listing.
- [G3: Guideflow video export](https://docs.guideflow.com/help/sharing-guideflow/export-in-gif-or-video) — interface-based export and the distinction from interactive sharing.

Open capability questions: unattended Guideflow video export; reliable per-learner correlation and event authentication for the selected integration; browser-level Guideflow step controls; supported HeyGen output formats for the chosen instructor; provider quotas and commercial terms. None should be silently treated as confirmed.
