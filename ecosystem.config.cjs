module.exports = {
  apps: [{
    name: 'kyle-rise-dashboard',
    script: 'server.cjs',
    cwd: '/Users/skynet/operations/kyle-rise-dashboard',
    env: { NODE_ENV: 'production', PORT: 3960 },
    max_memory_restart: '200M',
  }]
};
