import { eq, and, ne, sql, desc, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  tasks,
  taskStages,
  stagePhotos,
  taskHistory,
  rejectedSubmissions,
  employees,
  locations,
} from "../db/schema.js";

export type TaskRecord = typeof tasks.$inferSelect;
export type NewTaskRecord = typeof tasks.$inferInsert;
export type TaskStageRecord = typeof taskStages.$inferSelect;
export type NewTaskStageRecord = typeof taskStages.$inferInsert;

export const taskRepository = {
  async findById(id: string): Promise<TaskRecord | null> {
    const res = await db.select().from(tasks).where(eq(tasks.id, id));
    return res[0] || null;
  },

  async findAll(filters?: {
    employeeId?: string;
    locationId?: string;
    scheduledDate?: string;
    status?: string;
  }): Promise<TaskRecord[]> {
    let query = db.select().from(tasks);
    const conditions = [];

    if (filters?.employeeId) conditions.push(eq(tasks.employeeId, filters.employeeId));
    if (filters?.locationId) conditions.push(eq(tasks.locationId, filters.locationId));
    if (filters?.scheduledDate) conditions.push(eq(tasks.scheduledDate, filters.scheduledDate));
    if (filters?.status) {
      conditions.push(eq(tasks.status, filters.status as any));
    } else {
      conditions.push(ne(tasks.status, "cancelled"));
    }

    return db
      .select()
      .from(tasks)
      .where(and(...conditions))
     .orderBy(sql`scheduled_date DESC`, sql`start_time`);
  },

  async findConflictingTask(
    locationId: string,
    scheduledDate: string,
    excludeTaskId?: string
  ): Promise<(TaskRecord & { employeeName: string }) | null> {
    const conditions = [
      eq(tasks.locationId, locationId),
      eq(tasks.scheduledDate, scheduledDate),
      ne(tasks.status, "cancelled"),
    ];

    if (excludeTaskId) {
      conditions.push(ne(tasks.id, excludeTaskId));
    }

    const res = await db
      .select({
        task: tasks,
        employeeName: employees.name,
      })
      .from(tasks)
      .innerJoin(employees, eq(tasks.employeeId, employees.id))
      .where(and(...conditions));

    if (!res[0]) return null;
    return { ...res[0].task, employeeName: res[0].employeeName };
  },

  async findDuplicateTask(
    employeeId: string,
    locationId: string,
    scheduledDate: string,
    excludeTaskId?: string
  ): Promise<TaskRecord | null> {
    const conditions = [
      eq(tasks.employeeId, employeeId),
      eq(tasks.locationId, locationId),
      eq(tasks.scheduledDate, scheduledDate),
      ne(tasks.status, "cancelled"),
      ne(tasks.status, "expired"),
    ];

    if (excludeTaskId) {
      conditions.push(ne(tasks.id, excludeTaskId));
    }

    const res = await db.select().from(tasks).where(and(...conditions));
    return res[0] || null;
  },

  async findBlockingVisit(
    employeeId: string,
    scheduledDate: string,
    currentTaskId: string
  ): Promise<(TaskRecord & { locationName: string }) | null> {
    // A visit that has check-in but no check-out on the same date for the employee
    const res = await db
      .select({
        task: tasks,
        locationName: locations.name,
      })
      .from(tasks)
      .innerJoin(locations, eq(tasks.locationId, locations.id))
      .innerJoin(taskStages, and(eq(taskStages.taskId, tasks.id), eq(taskStages.type, "check_in")))
      .where(
        and(
          eq(tasks.employeeId, employeeId),
          eq(tasks.scheduledDate, scheduledDate),
          ne(tasks.id, currentTaskId),
          ne(tasks.status, "verified"),
          ne(tasks.status, "cancelled")
        )
      );

    // Verify that this task does not already have a check_out stage
    for (const row of res) {
      const outStage = await db
        .select()
        .from(taskStages)
        .where(and(eq(taskStages.taskId, row.task.id), eq(taskStages.type, "check_out")));
      if (outStage.length === 0) {
        return { ...row.task, locationName: row.locationName };
      }
    }

    return null;
  },

 async create(record: NewTaskRecord): Promise<TaskRecord> {
  await db.insert(tasks).values(record);
  const res = await db.select().from(tasks).where(eq(tasks.id, record.id!));
  return res[0];
},

 async update(id: string, patch: Partial<NewTaskRecord>): Promise<TaskRecord | null> {
  await db.update(tasks).set(patch).where(eq(tasks.id, id));
  const res = await db.select().from(tasks).where(eq(tasks.id, id));
  return res[0] || null;
},

async delete(id: string): Promise<boolean> {
  const existing = await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, id));
  if (!existing[0]) return false;
  await db.delete(tasks).where(eq(tasks.id, id));
  return true;
},

  // Stages
  async findStagesByTaskId(taskId: string): Promise<TaskStageRecord[]> {
    return db.select().from(taskStages).where(eq(taskStages.taskId, taskId));
  },

// async findStagesByTaskIds(taskIds: string[]): Promise<TaskStageRecord[]> {
//   if (taskIds.length === 0) return [];

//   const chunkSize = 100;
//   const all: TaskStageRecord[] = [];

//   for (let i = 0; i < taskIds.length; i += chunkSize) {
//     const chunk = taskIds.slice(i, i + chunkSize);
//     const rows = await db
//       .select()
//       .from(taskStages)
//       .where(inArray(taskStages.taskId, chunk));
//     all.push(...rows);
//   }

//   return all;
// },

async findStagesByTaskIds(taskIds: string[]): Promise<TaskStageRecord[]> {
  if (taskIds.length === 0) return [];

  // Avoid Drizzle inArray bug that generates `task_stagestask_id`
  // and avoid huge remote queries (Hostinger ECONNRESET)
  const chunkSize = 50;
  const all: TaskStageRecord[] = [];

  for (let i = 0; i < taskIds.length; i += chunkSize) {
    const chunk = taskIds.slice(i, i + chunkSize);

    const rows = await db
      .select()
      .from(taskStages)
      .where(
        sql`task_id IN (${sql.join(
          chunk.map((id) => sql`${id}`),
          sql`, `
        )})`
      );

    all.push(...rows);
  }

  return all;
},

  async findStage(taskId: string, type: "check_in" | "check_out"): Promise<TaskStageRecord | null> {
    const res = await db
      .select()
      .from(taskStages)
      .where(and(eq(taskStages.taskId, taskId), eq(taskStages.type, type)));
    return res[0] || null;
  },

  async findStageByIdempotencyKey(key: string): Promise<TaskStageRecord | null> {
    const res = await db.select().from(taskStages).where(eq(taskStages.idempotencyKey, key));
    return res[0] || null;
  },

async createStage(record: NewTaskStageRecord): Promise<TaskStageRecord> {
  await db.insert(taskStages).values(record);
  const res = await db.select().from(taskStages).where(eq(taskStages.id, record.id!));
  return res[0];
},
  async createStagePhoto(record: typeof stagePhotos.$inferInsert): Promise<void> {
    await db.insert(stagePhotos).values(record);
  },

  // Audit and History
  async createHistory(record: typeof taskHistory.$inferInsert): Promise<void> {
    await db.insert(taskHistory).values(record);
  },

  async findHistoryByTaskId(taskId: string): Promise<(typeof taskHistory.$inferSelect)[]> {
    return db
      .select()
      .from(taskHistory)
      .where(eq(taskHistory.taskId, taskId))
      .orderBy(sql`at DESC`);
  },

  // Rejected submissions
  async createRejectedSubmission(record: typeof rejectedSubmissions.$inferInsert): Promise<void> {
    await db.insert(rejectedSubmissions).values(record);
  },

  async findRejectedSubmissions(): Promise<(typeof rejectedSubmissions.$inferSelect)[]> {
    return db.select().from(rejectedSubmissions).orderBy(sql`received_at DESC`);
  },

  async findRejectedSubmissionById(id: string): Promise<typeof rejectedSubmissions.$inferSelect | null> {
    const res = await db.select().from(rejectedSubmissions).where(eq(rejectedSubmissions.id, id));
    return res[0] || null;
  },

  async updateRejectedSubmission(
    id: string,
    patch: Partial<typeof rejectedSubmissions.$inferInsert>
  ): Promise<void> {
    await db.update(rejectedSubmissions).set(patch).where(eq(rejectedSubmissions.id, id));
  },
};
