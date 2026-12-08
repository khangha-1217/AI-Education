const canonical = new URL(process.env.APP_ORIGIN ?? "http://localhost:3000");
const loopbackRedirects = canonical.hostname === "localhost" && canonical.port
  ? ["auth", "workspace"].map(path => ({
    source: `/${path}/:rest*`,
    has: [{ type: "header", key: "host", value: `127\\.0\\.0\\.1:${canonical.port}` }],
    destination: `${canonical.origin}/${path}/:rest*`,
    permanent: false,
  }))
  : [];

export default {
  experimental: {
    serverActions: {
      bodySizeLimit: "12mb",
    },
  },
  turbopack: {
    rules: {
      "*.properties": { loaders: ["./scripts/properties-loader.cjs"], as: "*.js" },
    },
  },
  webpack(config) {
    config.module.rules.push({ test: /\.properties$/, use: ["./scripts/properties-loader.cjs"] });
    return config;
  },
  async redirects() { return loopbackRedirects; },
};
