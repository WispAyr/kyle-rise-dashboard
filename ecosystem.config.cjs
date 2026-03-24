module.exports = {
  apps: [{
    name: 'kyle-rise-dashboard',
    script: 'server.js',
    cwd: __dirname,
    env: {
      NODE_ENV: 'production',
      PORT: 3950,
    },
    watch: ['server.js'],
    max_memory_restart: '150M',
  }],
};
