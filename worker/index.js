// Preserve the current static Worker; remote multiplayer is not hosted here.
export default {
  fetch(request, env) {
    return env.ASSETS.fetch(request);
  }
};
