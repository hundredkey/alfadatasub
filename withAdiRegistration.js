const { withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

module.exports = function withAdiRegistration(config) {
  return withDangerousMod(config, [
    "android",
    async (config) => {
      const platformProjectRoot = config.modRequest?.platformProjectRoot;

      if (!platformProjectRoot) {
        return config;
      }

      const assetsDir = path.join(
        platformProjectRoot,
        "app",
        "src",
        "main",
        "assets",
      );
      const propertiesFile = path.join(
        assetsDir,
        "adi-registration.properties",
      );

      fs.mkdirSync(assetsDir, { recursive: true });
      fs.writeFileSync(propertiesFile, "D5ORLYNJK3YWAAAAAAAAAAAAAA\n");

      return config;
    },
  ]);
};
