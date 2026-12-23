import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const PAYMENT_ID =
  "d0900000-0000-4000-8000-000000000001";

const TRANSACTION_ID =
  "d0900000-0000-4000-8000-000000000002";

const activeAllocation = {
  payment_id: PAYMENT_ID,
  transaction_id: TRANSACTION_ID,
  reversed_at: null,
};

const source = readFileSync(
  new URL(
    "../../lib/bank-import/get-bank-payment-origin.ts",
    import.meta.url
  ),
  "utf8"
);

const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

function loadHelper({
  rows = [],
  databaseError = null,
  activeRole = "admin",
  roles = ["admin"],
  authorizationError = null,
} = {}) {
  const calls = {
    authorization: 0,
    database: 0,
    activeRole: 0,
  };

  const user = {
    id: "synthetic-user",
    role: roles[0],
    roles,
  };

  const query = {
    select(columns) {
      assert.equal(
        columns,
        "transaction_id, payment_id, reversed_at"
      );

      return query;
    },

    eq(column, value) {
      assert.equal(column, "payment_id");
      assert.equal(value, PAYMENT_ID);

      return query;
    },

    async limit(count) {
      assert.equal(count, 2);

      return {
        data: rows,
        error: databaseError,
      };
    },
  };

  const modules = {
    "server-only": {},

    "@/lib/auth": {
      async requireAnyRole(...allowedRoles) {
        calls.authorization++;

        assert.deepEqual(
          allowedRoles,
          ["admin", "finance"]
        );

        if (authorizationError) {
          throw authorizationError;
        }

        return user;
      },
    },

    "@/lib/active-portal-view": {
      async getActivePortalRole(actualUser) {
        calls.activeRole++;
        assert.equal(actualUser, user);

        return activeRole;
      },
    },

    "@/lib/supabase/admin": {
      supabaseAdmin: {
        from(table) {
          calls.database++;

          assert.equal(
            table,
            "bank_transaction_allocations"
          );

          return query;
        },
      },
    },
  };

  const exports = {};

  vm.runInNewContext(compiled, {
    exports,

    require(name) {
      if (!Object.hasOwn(modules, name)) {
        throw new Error(
          `Unexpected module: ${name}`
        );
      }

      return modules[name];
    },
  });

  return {
    getOrigin: exports.getBankPaymentOrigin,
    calls,
  };
}

test("ORIGIN-01 Ordinary payment has no bank allocation", async () => {
  const { getOrigin } = loadHelper();

  const result = await getOrigin(
    PAYMENT_ID,
    "posted"
  );

  assert.equal(result.kind, "none");
});

test("ORIGIN-02 Active bank allocation is detected", async () => {
  const { getOrigin } = loadHelper({
    rows: [activeAllocation],
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "posted"
  );

  assert.equal(result.kind, "active");
  assert.equal(
    result.transactionId,
    TRANSACTION_ID
  );
  assert.equal(
    result.canOpenBankTransaction,
    true
  );
});

test("ORIGIN-03 Reversed bank allocation remains visible", async () => {
  const { getOrigin } = loadHelper({
    rows: [
      {
        ...activeAllocation,
        reversed_at: "2026-12-22T20:00:00Z",
      },
    ],
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "cancelled"
  );

  assert.equal(result.kind, "reversed");
  assert.equal(
    result.transactionId,
    TRANSACTION_ID
  );
});

test("ORIGIN-04 Finance portal can open a bank movement", async () => {
  const { getOrigin } = loadHelper({
    rows: [activeAllocation],
    roles: ["finance"],
    activeRole: "finance",
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "posted"
  );

  assert.equal(result.kind, "active");
  assert.equal(
    result.canOpenBankTransaction,
    true
  );
});

test("ORIGIN-05 Teacher portal cannot open bank movement", async () => {
  const { getOrigin } = loadHelper({
    rows: [activeAllocation],
    roles: ["admin", "teacher"],
    activeRole: "teacher",
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "posted"
  );

  assert.equal(result.kind, "active");
  assert.equal(
    result.canOpenBankTransaction,
    false
  );
});

test("ORIGIN-06 Unassigned finance role cannot open bank movement", async () => {
  const { getOrigin } = loadHelper({
    rows: [activeAllocation],
    roles: ["admin"],
    activeRole: "finance",
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "posted"
  );

  assert.equal(
    result.canOpenBankTransaction,
    false
  );
});

test("ORIGIN-07 Database error fails closed", async () => {
  const { getOrigin } = loadHelper({
    rows: null,
    databaseError: {
      code: "SYNTHETIC_DATABASE_ERROR",
    },
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "posted"
  );

  assert.equal(
    result.kind,
    "unavailable"
  );
});

test("ORIGIN-08 Multiple allocations fail closed", async () => {
  const { getOrigin } = loadHelper({
    rows: [
      activeAllocation,
      activeAllocation,
    ],
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "posted"
  );

  assert.equal(
    result.kind,
    "unavailable"
  );
});

test("ORIGIN-09 Active allocation with cancelled payment fails closed", async () => {
  const { getOrigin } = loadHelper({
    rows: [activeAllocation],
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "cancelled"
  );

  assert.equal(
    result.kind,
    "unavailable"
  );
});

test("ORIGIN-10 Reversed allocation with posted payment fails closed", async () => {
  const { getOrigin } = loadHelper({
    rows: [
      {
        ...activeAllocation,
        reversed_at: "2026-12-22T20:00:00Z",
      },
    ],
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "posted"
  );

  assert.equal(
    result.kind,
    "unavailable"
  );
});

test("ORIGIN-11 Invalid payment UUID avoids database access", async () => {
  const { getOrigin, calls } =
    loadHelper();

  const result = await getOrigin(
    "invalid-id",
    "posted"
  );

  assert.equal(
    result.kind,
    "unavailable"
  );

  assert.equal(calls.authorization, 1);
  assert.equal(calls.database, 0);
});

test("ORIGIN-12 Authorization runs before database access", async () => {
  const denial = new Error(
    "SYNTHETIC_FORBIDDEN"
  );

  const { getOrigin, calls } =
    loadHelper({
      authorizationError: denial,
    });

  await assert.rejects(
    () => getOrigin(PAYMENT_ID, "posted"),
    /SYNTHETIC_FORBIDDEN/
  );

  assert.equal(calls.authorization, 1);
  assert.equal(calls.database, 0);
});

test("ORIGIN-13 Invalid transaction UUID fails closed", async () => {
  const { getOrigin } = loadHelper({
    rows: [
      {
        ...activeAllocation,
        transaction_id: "invalid-id",
      },
    ],
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "posted"
  );

  assert.equal(
    result.kind,
    "unavailable"
  );
});

test("ORIGIN-14 Unexpected payment reference fails closed", async () => {
  const { getOrigin } = loadHelper({
    rows: [
      {
        ...activeAllocation,
        payment_id: TRANSACTION_ID,
      },
    ],
  });

  const result = await getOrigin(
    PAYMENT_ID,
    "posted"
  );

  assert.equal(
    result.kind,
    "unavailable"
  );
});
