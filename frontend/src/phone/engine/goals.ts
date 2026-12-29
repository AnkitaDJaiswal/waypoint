import type { LifeArea, MilestoneContext } from '../../api';
import { marks, type Database, type Row } from './database';

/** In plain words: what other pages may read about goals on the phone: the life areas, and which goal a task serves. */
export class Goals {
  constructor(private readonly db: Database) {}

  lifeAreas(): LifeArea[] {
    return this.db.all<{ id: number; name: string; color: string; sortOrder: number; archived: number }>(
      'select id, name, color, sort_order as "sortOrder", archived from life_area order by sort_order, id')
      .map((a) => ({ ...a, archived: a.archived === 1 }));
  }

  milestoneContext(ids: number[]): MilestoneContext[] {
    return this.db.all<Row>(`select m.id as "milestoneId", m.title as "milestoneTitle", g.id as "goalId", g.title as "goalTitle",
      g.life_area_id as "lifeAreaId" from milestone m join goal g on g.id = m.goal_id where m.id in (${marks(ids)}) order by m.id`,
    ...ids) as unknown as MilestoneContext[];
  }
}
