import { type CreateSubjectToken, type SubjectToken, SubjectTokens } from '@logto/schemas';
import { sql, type CommonQueryMethods } from '@silverhand/slonik';

import { buildFindEntityByIdWithPool } from '#src/database/find-entity-by-id.js';
import { buildInsertIntoWithPool } from '#src/database/insert-into.js';
import { buildUpdateWhereWithPool } from '#src/database/update-where.js';
import { convertToIdentifiers, type OmitAutoSetFields } from '#src/utils/sql.js';

const { table, fields } = convertToIdentifiers(SubjectTokens);

export const createSubjectTokenQueries = (pool: CommonQueryMethods) => {
  const insertSubjectToken = buildInsertIntoWithPool(pool)(SubjectTokens, {
    returning: true,
  });

  const findSubjectToken = buildFindEntityByIdWithPool(pool)(SubjectTokens);

  const updateSubjectToken = buildUpdateWhereWithPool(pool)(SubjectTokens, true);

  const updateSubjectTokenById = async (
    id: string,
    set: Partial<OmitAutoSetFields<CreateSubjectToken>>
  ) => updateSubjectToken({ set, where: { id }, jsonbMode: 'merge' });

  /**
   * Atomically mark an unexpired, unused token as consumed, so that of any concurrent attempts
   * exactly one succeeds. Returns `null` if there is no such token.
   */
  const consumeSubjectToken = async (id: string) =>
    pool.maybeOne<SubjectToken>(sql`
      update ${table}
      set ${fields.consumedAt} = now()
      where ${fields.id} = ${id}
      and ${fields.consumedAt} is null
      and ${fields.expiresAt} > now()
      returning ${sql.join(Object.values(fields), sql`, `)}
    `);

  return {
    insertSubjectToken,
    findSubjectToken,
    updateSubjectTokenById,
    consumeSubjectToken,
  };
};
