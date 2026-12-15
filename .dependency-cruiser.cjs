/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular dependencies are forbidden (AGENTS.md §7).',
      from: {},
      to: { circular: true },
    },
    {
      name: 'ui-cannot-import-server-layers',
      severity: 'error',
      comment:
        'Frontend UI (app, components, hooks) may only import shared/lib/components/hooks, never modules/db/workers (AGENTS.md §4).',
      from: { path: '^(app(?!/api)|components|hooks)/' },
      to: { path: '^(modules|db|workers)/' },
    },
    {
      name: 'module-internals-encapsulated',
      severity: 'error',
      comment:
        'Cross-module and API imports must go through modules/<name>/index.ts only (AGENTS.md §4).',
      from: { path: '^(app/api|modules|workers|tests)/' },
      to: {
        path: '^modules/([^/]+)/(.+)$',
        pathNot: '^modules/$1/index\\.ts$',
        reachable: false,
      },
    },
    {
      name: 'cross-module-must-use-public-index',
      severity: 'error',
      comment:
        'Importing internals of another module is forbidden; use modules/<name>/index.ts (AGENTS.md §4).',
      from: { path: '^modules/([^/]+)/' },
      to: {
        path: '^modules/([^/]+)/(.+)$',
        pathNot: ['^modules/$1/', '^modules/[^/]+/index\\.ts$'],
      },
    },
    {
      name: 'api-must-use-module-public-index',
      severity: 'error',
      comment: 'app/api route handlers must import modules/<name>/index.ts only (AGENTS.md §4).',
      from: { path: '^(app/api|workers)/' },
      to: {
        path: '^modules/[^/]+/(?!index\\.ts$).+',
      },
    },
    {
      name: 'modules-cannot-import-app-or-workers',
      severity: 'error',
      comment: 'Modules cannot depend on app or workers (AGENTS.md §4).',
      from: { path: '^modules/' },
      to: { path: '^(app|components|hooks|workers)/' },
    },
    {
      name: 'users-cannot-import-auth',
      severity: 'error',
      comment: 'D-064 identity boundary: auth may read users, users must never import auth.',
      from: { path: '^modules/users/' },
      to: { path: '^modules/auth/' },
    },
    {
      name: 'shared-must-stay-pure',
      severity: 'error',
      comment: 'shared/ cannot import app, components, hooks, modules, db, or workers.',
      from: { path: '^shared/' },
      to: { path: '^(app|components|hooks|modules|db|workers)/' },
    },
    {
      name: 'db-cannot-import-app-or-modules',
      severity: 'error',
      comment: 'db/ cannot import app, components, hooks, modules, or workers.',
      from: { path: '^db/' },
      to: { path: '^(app|components|hooks|modules|workers)/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
  },
};
