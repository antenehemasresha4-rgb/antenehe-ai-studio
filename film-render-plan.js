/**
 * Deterministic feature-film coverage planner.
 * It never duplicates storyboard prompts to fake runtime: each planned shot must
 * have its own approved storyboard record and English generation prompt.
 */
export const DEFAULT_FEATURE_DURATION_MINUTES = 15;
export const DEFAULT_SHOT_DURATION_SECONDS = 5;
export const MAX_FEATURE_DURATION_MINUTES = 180;
export const MAX_SHOT_DURATION_SECONDS = 10;

export function createFilmRenderPlan(project, options = {}) {
  const targetDurationMinutes = Number(options.targetDurationMinutes ?? project?.targetDurationMinutes ?? DEFAULT_FEATURE_DURATION_MINUTES);
  const shotDurationSeconds = Number(options.shotDurationSeconds ?? project?.targetShotDurationSeconds ?? DEFAULT_SHOT_DURATION_SECONDS);
  if (!Number.isFinite(targetDurationMinutes) || targetDurationMinutes < 1 || targetDurationMinutes > MAX_FEATURE_DURATION_MINUTES) {
    throw new RangeError("Target duration must be between 1 and 180 minutes.");
  }
  if (!Number.isFinite(shotDurationSeconds) || shotDurationSeconds < 2 || shotDurationSeconds > MAX_SHOT_DURATION_SECONDS) {
    throw new RangeError("Shot duration must be between 2 and 10 seconds.");
  }

  const scenes = new Map((project?.scenes || []).filter(scene => scene?.id).map(scene => [String(scene.id), scene]));
  const seenPrompts = new Set();
  const storyboard = (project?.records?.storyboards || []).filter(row => {
    if (!row || typeof row.prompt !== "string" || row.prompt.trim().length < 30) return false;
    const promptWords = row.prompt.trim().split(/\s+/u).filter(Boolean).length;
    if (promptWords < 35) return false;
    if (!scenes.has(String(row.sceneId || ""))) return false;
    const letters = Array.from(row.prompt).filter(char => /\p{L}/u.test(char));
    if (!letters.length) return false;
    const ethiopic = letters.filter(char => {
      const point = char.codePointAt(0) || 0;
      return point >= 0x1200 && point <= 0x137f;
    }).length;
    if (ethiopic / letters.length > 0.18) return false;
    const fingerprint = row.prompt.trim().toLowerCase().replace(/\s+/g, " ");
    if (seenPrompts.has(fingerprint)) return false;
    seenPrompts.add(fingerprint);
    return true;
  });
  const requiredSeconds = Math.ceil(targetDurationMinutes * 60);
  const requiredShots = Math.ceil(requiredSeconds / shotDurationSeconds);
  const rows = storyboard.map((row, index) => {
    const scene = scenes.get(String(row.sceneId || "")) || {};
    return {
      order: index + 1,
      sceneId: row.sceneId || "",
      sceneNumber: Number(scene.number || 0),
      scene: scene.name || row.scene || "Unassigned scene",
      frame: row.frame ?? index + 1,
      durationSeconds: shotDurationSeconds,
      prompt: row.prompt.trim(),
      continuity: row.continuity || "",
      camera: row.camera || "",
      lighting: row.lighting || ""
    };
  });
  const plannedSeconds = rows.reduce((sum, row) => sum + row.durationSeconds, 0);
  const missingShots = Math.max(0, requiredShots - rows.length);
  const excessShots = Math.max(0, rows.length - requiredShots);

  // A feature film is not covered merely because the total shot count is high.
  // Allocate at least one coverage target to every saved scene.
  const sceneIds = Array.from(scenes.keys());
  const sceneCounts = new Map(sceneIds.map(id => [id, 0]));
  for (const row of rows) {
    const id = String(row.sceneId || "");
    if (sceneCounts.has(id)) sceneCounts.set(id, sceneCounts.get(id) + 1);
  }
  const baseSceneTarget = sceneIds.length ? Math.floor(requiredShots / sceneIds.length) : 0;
  const sceneRemainder = sceneIds.length ? requiredShots % sceneIds.length : 0;
  const sceneCoverage = sceneIds.map((sceneId, index) => {
    const targetShots = baseSceneTarget + (index < sceneRemainder ? 1 : 0);
    const availableShots = sceneCounts.get(sceneId) || 0;
    return {
      sceneId,
      scene: String(scenes.get(sceneId)?.name || "Scene"),
      targetShots,
      availableShots,
      missingShots: Math.max(0, targetShots - availableShots)
    };
  });
  const sceneCoverageMissingShots = sceneCoverage.reduce((sum, scene) => sum + scene.missingShots, 0);
  const sceneCoverageImpossible = sceneIds.length > requiredShots;
  const sceneCoverageReady = sceneCoverage.length > 0 && !sceneCoverageImpossible && sceneCoverageMissingShots === 0;
  return {
    format: "antenehe-feature-film-render-plan",
    version: 1,
    language: project?.language || "am",
    projectId: String(project?.id || ""),
    projectTitle: String(project?.title || "Untitled film"),
    targetDurationMinutes,
    targetDurationSeconds: requiredSeconds,
    shotDurationSeconds,
    requiredShots,
    availableStoryboardShots: rows.length,
    plannedSeconds,
    plannedDurationMinutes: Number((plannedSeconds / 60).toFixed(2)),
    missingShots,
    excessShots,
    sceneCoverage,
    sceneCoverageMissingShots,
    sceneCoverageImpossible,
    sceneCoverageReady,
    readyForFullDuration: missingShots === 0 && sceneCoverageReady,
    shots: rows
  };
}

export function buildFilmRenderPlanCsv(plan) {
  const headers = ["order", "scene_id", "scene_number", "scene", "frame", "duration_seconds", "generation_prompt", "continuity", "camera", "lighting"];
  const quote = value => '"' + String(value ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ") + '"';
  return [
    headers,
    ...(plan?.shots || []).map(row => [
      row.order, row.sceneId, row.sceneNumber, row.scene, row.frame,
      row.durationSeconds, row.prompt, row.continuity, row.camera, row.lighting
    ])
  ].map(row => row.map(quote).join(",")).join("\r\n");
}
