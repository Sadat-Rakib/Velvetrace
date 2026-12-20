(function () {
  var script = document.currentScript;
  if (!script) return;
  var website = script.getAttribute("data-website-id");
  if (!website) return;
  var host = script.getAttribute("data-host-url") || new URL(script.src).origin;

  // A stable visitor key for assignment. Stored locally, never sent
  // anywhere except as part of the exposure event properties below.
  var visitorKey = null;
  try {
    visitorKey = window.localStorage.getItem("velvetrace-ab-visitor");
    if (!visitorKey) {
      visitorKey = Math.random().toString(36).slice(2) + Date.now().toString(36);
      window.localStorage.setItem("velvetrace-ab-visitor", visitorKey);
    }
  } catch (e) {
    visitorKey = "anonymous";
  }

  function hash(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967296;
  }

  function assign(experiment) {
    var total = experiment.variants.reduce(function (sum, v) { return sum + v.weight; }, 0);
    var roll = hash(website + ":" + experiment.key + ":" + visitorKey) * total;
    for (var i = 0; i < experiment.variants.length; i++) {
      roll -= experiment.variants[i].weight;
      if (roll <= 0) return experiment.variants[i].name;
    }
    return experiment.variants[experiment.variants.length - 1].name;
  }

  var assignments = {};
  window.velvetraceAb = {
    variant: function (key) { return assignments[key] || null; },
    assignments: assignments,
  };

  fetch(host + "/api/velvetrace/experiments/config?websiteId=" + encodeURIComponent(website))
    .then(function (res) { return res.json(); })
    .then(function (data) {
      (data.experiments || []).forEach(function (experiment) {
        var variant = assign(experiment);
        assignments[experiment.key] = variant;
        document.documentElement.setAttribute("data-velvetrace-ab-" + experiment.key, variant);
        if (window.velvetrace && window.velvetrace.track) {
          window.velvetrace.track("experiment-exposure", {
            experiment: experiment.key, variant: variant,
          });
        }
      });
    })
    .catch(function () { /* experiments must never break the page */ });
})();
