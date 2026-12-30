const { withAppBuildGradle } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

function loadEnvFile(projectRoot) {
  const envPath = path.join(projectRoot, '.env');
  const vars = {};
  if (!fs.existsSync(envPath)) return vars;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

function escapeGroovySingleQuoted(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function hasReleaseSigningConfig(contents) {
  const startMatch = contents.match(/signingConfigs\s*\{/);
  if (!startMatch) return false;
  let depth = 0;
  let blockEnd = -1;
  for (let i = startMatch.index; i < contents.length; i++) {
    if (contents[i] === '{') depth++;
    else if (contents[i] === '}') {
      depth--;
      if (depth === 0) {
        blockEnd = i;
        break;
      }
    }
  }
  if (blockEnd === -1) return false;
  const signingBlock = contents.slice(startMatch.index, blockEnd + 1);
  return /\brelease\s*\{/.test(signingBlock);
}

module.exports = function withAndroidReleaseSigning(config) {
  // Never override Expo EAS Build managed credentials
  if (process.env.EAS_BUILD) {
    return config;
  }

  return withAppBuildGradle(config, (cfg) => {
    const projectRoot = cfg.modRequest.projectRoot;
    const envVars = loadEnvFile(projectRoot);

    const storeFile = process.env.ANDROID_KEYSTORE_FILE || envVars.ANDROID_KEYSTORE_FILE;
    const storePassword = process.env.ANDROID_KEYSTORE_PASSWORD || envVars.ANDROID_KEYSTORE_PASSWORD;
    const keyAlias = process.env.ANDROID_KEY_ALIAS || envVars.ANDROID_KEY_ALIAS;
    const keyPassword = process.env.ANDROID_KEY_PASSWORD || envVars.ANDROID_KEY_PASSWORD || storePassword;

    let contents = cfg.modResults.contents;

    // Only inject if keystore env vars are configured locally
    if (!storeFile || !storePassword || !keyAlias) {
      return cfg;
    }
    const resolvedStorePath = path.isAbsolute(storeFile)
      ? storeFile
      : path.resolve(projectRoot, storeFile);
    if (!fs.existsSync(resolvedStorePath)) {
      return cfg;
    }

    const releaseSigningBlock = `        release {
            storeFile file('${escapeGroovySingleQuoted(storeFile.replace(/\\/g, '/'))}')
            storePassword '${escapeGroovySingleQuoted(storePassword)}'
            keyAlias '${escapeGroovySingleQuoted(keyAlias)}'
            keyPassword '${escapeGroovySingleQuoted(keyPassword)}'
        }`;

    if (!contents.includes('signingConfigs {')) {
      return cfg;
    }

    if (!hasReleaseSigningConfig(contents)) {
      contents = contents.replace(
        /(signingConfigs\s*\{\s*\r?\n)/,
        `$1${releaseSigningBlock}\n`
      );
    }

    // Point release buildType to signingConfigs.release instead of signingConfigs.debug
    contents = contents.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      '$1signingConfig signingConfigs.release'
    );

    cfg.modResults.contents = contents;
    return cfg;
  });
};
