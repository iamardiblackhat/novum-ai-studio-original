export interface AgnesTask {
  task_id: string;
  task_type?: string;
  status: string;
  current_message?: string;
  current_step?: string;
  current_status?: string;
  progress?: number;
  final_video_file?: string;
  video_model?: string;
  active?: boolean;
  prompt?: string;
  creative_name?: string;
  error_message?: string;
}
export async function studioJson(res: Response) {
  const data = await res.json();
  if (!res.ok || data.error || data.ok === false) {
    const detail = data.error || data.detail || `Request failed (HTTP ${res.status}).`;
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  return data;
}
export async function waitForAgnesTask(taskId: string, onProgress?: (task: AgnesTask) => void) {
  const deadline = Date.now() + 8 * 60 * 60 * 1000;
  while (Date.now() < deadline) {
    const task: AgnesTask = await studioJson(await fetch(`/api/agnes/tasks/${taskId}`, { cache: "no-store" }));
    onProgress?.(task);
    if (task.status === "completed") {
      if (!task.final_video_file) throw new Error("Agnes completed without an output file.");
      return { task_id: taskId, url: `/api/agnes/${task.task_type === "image" ? "image" : "video"}/${taskId}`, modelUsed: task.video_model || "Agnes" };
    }
    if (["failed", "stopped", "cancelled"].includes(task.status)) throw new Error(task.current_message || task.error_message || `Task ${task.status}.`);
    if (task.active === false) throw new Error("Task is paused or needs resuming. Open the Agnes workspace to continue it.");
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  throw new Error("Stopped watching after eight hours. The saved job is available in the Agnes workspace.");
}
