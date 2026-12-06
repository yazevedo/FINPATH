// Finpath · interações da tela "O que você quer conquistar?"
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const valor = $('#valor');
  const guardado = $('#guardado');
  const customName = $('#custom-name');
  const prazoCustom = $('#prazo-custom');
  const hint = $('#hint');

  const brl = (n) => 'R$ ' + n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const onlyNumber = (el) => Number(el.value.replace(/\D/g, '')) || 0;

  // ---------- Sidebar ----------
  const sidebar = $('#sidebar');
  const toggle = $('#sidebar-toggle');
  toggle.addEventListener('click', () => {
    const open = sidebar.dataset.open !== 'true';
    sidebar.dataset.open = String(open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fechar menu lateral' : 'Abrir menu lateral');
  });

  // ---------- Máscara de moeda ----------
  function maskMoney(el) {
    const digits = el.value.replace(/\D/g, '').slice(0, 9);
    el.value = digits ? Number(digits).toLocaleString('pt-BR') : '';
  }
  [valor, guardado].forEach((el) => el.addEventListener('input', () => { maskMoney(el); update(); }));
  prazoCustom.addEventListener('input', () => {
    prazoCustom.value = prazoCustom.value.replace(/\D/g, '').slice(0, 3);
    update();
  });
  customName.addEventListener('input', clearErrors);
  [valor, guardado, customName].forEach((input) => {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Tab' && !event.shiftKey && !input.value.trim()) {
        input.value = input.dataset.suggestion;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  });

  // ---------- Objetivo ----------
  const goals = $$('#goals button');
  goals.forEach((btn) =>
    btn.addEventListener('click', () => {
      goals.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      const isCustom = btn.dataset.goal === 'Personalizado';
      $('#custom-name-wrap').classList.toggle('hidden', !isCustom);
      if (isCustom) customName.focus();
      clearErrors();
    })
  );
  const selectedGoal = () => goals.find((b) => b.getAttribute('aria-pressed') === 'true');

  // ---------- Prazo ----------
  const chips = $$('#prazo-chips button');
  chips.forEach((chip) =>
    chip.addEventListener('click', () => {
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      const custom = chip.dataset.meses === 'custom';
      $('#prazo-custom-wrap').classList.toggle('hidden', !custom);
      if (custom) prazoCustom.focus();
      update();
    })
  );
  function getPrazo() {
    const chip = chips.find((c) => c.getAttribute('aria-pressed') === 'true');
    if (!chip) return 0;
    return chip.dataset.meses === 'custom' ? Number(prazoCustom.value) || 0 : Number(chip.dataset.meses);
  }

  // ---------- Resumo ao vivo ----------
  function update() {
    const v = onlyNumber(valor);
    const g = onlyNumber(guardado);
    const m = getPrazo();
    if (!v || !m) {
      hint.textContent = 'Preencha o valor e o prazo para ver quanto precisa guardar por mês.';
      return;
    }
    if (g >= v) {
      hint.textContent = 'Você já tem o valor da meta guardado. Que tal aumentar o objetivo?';
      return;
    }
    const mensal = (v - g) / m;
    hint.innerHTML = `Para juntar <strong>${brl(v - g)}</strong> em <strong>${m} ${m === 1 ? 'mês' : 'meses'}</strong>, você precisa guardar cerca de <strong>${brl(Math.ceil(mensal * 100) / 100)}</strong> por mês.`;
  }

  // ---------- Validação ----------
  function setError(name, msg) {
    const p = $(`[data-error-for="${name}"]`);
    if (p) p.textContent = msg;
    const field = { valor, guardado, prazo: prazoCustom, 'custom-name': customName }[name];
    if (field) {
      if (msg) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    }
  }
  function clearErrors() {
    ['goal', 'custom-name', 'valor', 'prazo', 'guardado'].forEach((n) => setError(n, ''));
  }

  function validate() {
    clearErrors();
    let ok = true;
    const goal = selectedGoal();
    if (!goal) { setError('goal', 'Escolha um objetivo para continuar.'); ok = false; }
    if (goal && goal.dataset.goal === 'Personalizado' && customName.value.trim().length < 2) {
      setError('custom-name', 'Dê um nome para a sua meta.'); ok = false;
    }
    const v = onlyNumber(valor), g = onlyNumber(guardado), m = getPrazo();
    if (v <= 0) { setError('valor', 'Informe o valor da meta.'); ok = false; }
    if (m < 1 || m > 600) { setError('prazo', 'Escolha um prazo ou informe de 1 a 600 meses.'); ok = false; }
    if (v > 0 && g >= v) { setError('guardado', 'O valor guardado precisa ser menor que o valor da meta.'); ok = false; }
    return ok;
  }

  // ---------- Enviar ----------
  $('#goal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate()) {
      const first = $('[aria-invalid="true"]') || $('[data-error-for="goal"]');
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const goal = selectedGoal();
    const meta = {
      objetivo: goal.dataset.goal === 'Personalizado' ? customName.value.trim() : goal.dataset.goal,
      valorMeta: onlyNumber(valor),
      prazoMeses: getPrazo(),
      jaGuardado: onlyNumber(guardado)
    };
    const toast = $('#toast');
    try {
      localStorage.setItem('finpath:meta', JSON.stringify(meta));
    } catch (err) {
      toast.querySelector('p').textContent = 'Não foi possível salvar a meta';
      $('#toast-text').textContent = 'Verifique as permissões de armazenamento do navegador e tente novamente.';
      toast.classList.remove('hidden');
      clearTimeout(toast._t);
      toast._t = setTimeout(() => toast.classList.add('hidden'), 5000);
      return;
    }

    $('#toast-text').textContent = `${meta.objetivo}: ${brl(meta.valorMeta)} em ${meta.prazoMeses} meses, com ${brl(meta.jaGuardado)} já guardados.`;
    toast.querySelector('p').textContent = 'Meta salva!';
    toast.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.add('hidden'), 5000);
  });

  update();
})();
