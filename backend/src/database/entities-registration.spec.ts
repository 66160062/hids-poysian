import * as fs from 'fs';
import * as path from 'path';
import { getMetadataArgsStorage } from 'typeorm';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { ENTITIES } from './typeorm.config';
import { InspectionJob } from '../inspection-jobs/entities/inspection-job.entity';
import { HouseType } from '../house-types/entities/house-type.entity';
import { HousePlan } from '../house-plans/entities/house-plan.entity';
import { InspectionRound } from '../inspection-rounds/entities/inspection-round.entity';

const collectEntityFiles = (dir: string): string[] => {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectEntityFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.entity.ts')) {
      results.push(fullPath);
    }
  }
  return results;
};

const extractDecoratedEntityClassNames = (filePath: string): string[] => {
  const content = fs.readFileSync(filePath, 'utf8');
  if (!/@Entity\s*\(/.test(content)) {
    return [];
  }
  const matches = content.matchAll(
    /@Entity\s*\([^)]*\)[\s\S]*?export\s+class\s+(\w+)/g,
  );
  return Array.from(matches, (m) => m[1]);
};

describe('Entity registration & PR #179 column metadata', () => {
  const namingStrategy = new SnakeNamingStrategy();

  it('registers every @Entity() class under backend/src in ENTITIES without duplicates', () => {
    const srcRoot = path.resolve(__dirname, '..');
    const entityFiles = collectEntityFiles(srcRoot);
    const discoveredEntityNames = entityFiles.flatMap(
      extractDecoratedEntityClassNames,
    );

    const registeredNames = ENTITIES.map((entity) => entity.name);

    expect(new Set(registeredNames).size).toBe(registeredNames.length);
    expect(discoveredEntityNames.length).toBeGreaterThan(0);

    const missingFromConfig = discoveredEntityNames.filter(
      (name) => !registeredNames.includes(name),
    );
    expect(missingFromConfig).toEqual([]);
    expect(registeredNames).toHaveLength(discoveredEntityNames.length);
  });

  it('resolves expected table names and snake_case column metadata for all 5 PR #179 columns', () => {
    const storage = getMetadataArgsStorage();

    const resolveTableName = (target: new () => object): string => {
      const tableMeta = storage.tables.find((t) => t.target === target);
      expect(tableMeta).toBeDefined();
      return namingStrategy.tableName(target.name, tableMeta?.name ?? '');
    };

    const resolveColumn = (target: new () => object, propertyName: string) => {
      const columnMeta = storage.columns.find(
        (c) => c.target === target && c.propertyName === propertyName,
      );
      expect(columnMeta).toBeDefined();
      const dbColumnName = namingStrategy.columnName(
        propertyName,
        columnMeta?.options.name ?? '',
        [],
      );
      return {
        dbColumnName,
        options: columnMeta?.options,
      };
    };

    expect(resolveTableName(InspectionJob)).toBe('inspection_job');
    expect(resolveTableName(HouseType)).toBe('house_type');
    expect(resolveTableName(HousePlan)).toBe('house_plans');
    expect(resolveTableName(InspectionRound)).toBe('inspection_round');

    // 1. inspection_job.customer_share_code
    const customerShareCode = resolveColumn(InspectionJob, 'customerShareCode');
    expect(customerShareCode.dbColumnName).toBe('customer_share_code');
    expect(customerShareCode.options?.type).toBe('varchar');
    expect(customerShareCode.options?.length).toBe(16);
    expect(customerShareCode.options?.nullable).toBe(true);
    expect(customerShareCode.options?.unique).toBe(true);

    // 2. house_type.plan_layout
    const planLayout = resolveColumn(HouseType, 'planLayout');
    expect(planLayout.dbColumnName).toBe('plan_layout');
    expect(planLayout.options?.type).toBe('varchar');
    expect(planLayout.options?.length).toBe(10);
    expect(planLayout.options?.default).toBe('FLOORS');

    // 3. house_plans.section
    const section = resolveColumn(HousePlan, 'section');
    expect(section.dbColumnName).toBe('section');
    expect(section.options?.type).toBe('varchar');
    expect(section.options?.length).toBe(20);
    expect(section.options?.default).toBe('MAIN');

    // 4. house_plans.section_label
    const sectionLabel = resolveColumn(HousePlan, 'sectionLabel');
    expect(sectionLabel.dbColumnName).toBe('section_label');
    expect(sectionLabel.options?.type).toBe('varchar');
    expect(sectionLabel.options?.length).toBe(100);
    expect(sectionLabel.options?.nullable).toBe(true);

    // 5. inspection_round.is_backdated
    const isBackdated = resolveColumn(InspectionRound, 'isBackdated');
    expect(isBackdated.dbColumnName).toBe('is_backdated');
    expect(isBackdated.options?.type).toBe('boolean');
    expect(isBackdated.options?.default).toBe(false);
  });
});
