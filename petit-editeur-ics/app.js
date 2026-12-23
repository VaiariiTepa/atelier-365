(function () {
  'use strict';
  const c = globalThis.AtlasICS;
  const get = x => document.getElementById(x);
  const editor = get('editor');
  const ids = ['title','startDate','startTime','endDate','endTime','place','notes'];
  const inputs = Object.fromEntries(ids.map(id => [id, get(id)]));
  const status = get('notice');
  const errorBanner = get('top-error');
  let trackedStart = '';
  let showErrors = false;
  function values() {
    return Object.fromEntries(ids.map(id => [id, inputs[id].value]));
  }
  function clearStatus() {
    status.textContent = '';
    errorBanner.hidden = true;
    errorBanner.textContent = '';
  }
  function defaults() {
    const today = c.localDateValue();
    inputs.startDate.value = today;
    inputs.endDate.value = today;
    inputs.startTime.value = '11:00';
    inputs.endTime.value = '11:30';
    trackedStart = today;
  }
  function showPreview() {
    const v = values();
    get('preview-name').textContent = c.cleanText(v.title) || 'Ton événement';
    get('preview-start').textContent = c.prettyCivil(v.startDate, v.startTime);
    get('preview-end').textContent = c.prettyCivil(v.endDate, v.endTime);
    const place = c.cleanText(v.place);
    get('preview-place').textContent = place ? 'Lieu : ' + place : '';
    get('preview-place').hidden = !place;
  }
  function paintErrors(errors) {
    for (const id of ids) {
      const e = get(id + '-error'), x = inputs[id], message = errors[id];
      e.textContent = message || '';
      e.hidden = !message;
      if (message) x.setAttribute('aria-invalid','true');
      else x.removeAttribute('aria-invalid');
    }
  }
  editor.addEventListener('input', e => {
    if (e.target === inputs.startDate && inputs.startDate.value) {
      if (inputs.endDate.value === trackedStart || !inputs.endDate.value) {
        inputs.endDate.value = inputs.startDate.value;
      }
      trackedStart = inputs.startDate.value;
    }
    clearStatus();
    showPreview();
    if (showErrors) paintErrors(c.validate(values()).errors);
  });
  get('demo').addEventListener('click', () => {
    defaults();
    inputs.title.value = 'Pause lecture';
    inputs.place.value = '';
    inputs.notes.value = '';
    clearStatus();
    paintErrors({});
    showPreview();
    showErrors = false;
    status.textContent = 'Exemple chargé : Pause lecture, de 11 h à 11 h 30.';
    inputs.title.focus();
  });
  editor.addEventListener('submit', e => {
    e.preventDefault();
    clearStatus();
    showErrors = true;
    const v = values(), result = c.validate(v);
    paintErrors(result.errors);
    if (!result.ok) {
      const first = ids.find(x => result.errors[x]);
      if (first === 'place' || first === 'notes') get('details').open = true;
      errorBanner.hidden = false;
      errorBanner.textContent = 'Le fichier n’a pas été créé. Vérifie le champ indiqué.';
      inputs[first]?.focus();
      return;
    }
    let url;
    try {
      const saved = c.serialize(v);
      url = URL.createObjectURL(new Blob([saved.content], {type:'text/calendar;charset=utf-8'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = saved.filename;
      link.hidden = true;
      document.body.append(link);
      link.click();
      link.remove();
      const keep = url;
      url = undefined;
      setTimeout(() => URL.revokeObjectURL(keep), 60_000);
      status.textContent = 'Téléchargement demandé : ' + saved.filename + '. Vérifie l’heure à l’import.';
      showErrors = false;
    } catch {
      if (url) URL.revokeObjectURL(url);
      errorBanner.hidden = false;
      errorBanner.textContent = 'Ton navigateur n’a pas pu préparer le fichier. Essaie avec une version récente.';
    }
  });
  defaults();
  showPreview();
})();
