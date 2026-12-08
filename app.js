const API_URL = "https://script.google.com/macros/s/AKfycbwNsmuPgrqZm5JiBX9poiCpDGjp7kuusbzW4jn20CrgUMzvLYUblAl-dxvEWOBdCWwRuw/exec";

// Estado em memória na máquina do usuário
let state = {
  lancamentos: [],
  fechamentos: [],
  mesSelecionado: null, // formato "mm/aaaa"
  registroSelecionado: null
};

// Elementos DOM
const pages = {
  home: document.getElementById("page-home"),
  inserir: document.getElementById("page-inserir"),
  relatorio: document.getElementById("page-relatorio")
};

const statusBanner = document.getElementById("statusBanner");

// Inicialização
document.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  setDataHojeNoFormulario();
  carregarDadosDaPlanilha();
});

function bindEvents() {
  // Navegação
  document.getElementById("btnGoInserir").addEventListener("click", () => {
    setDataHojeNoFormulario();
    mostrarPagina("inserir");
  });

  document.getElementById("btnGoRelatorio").addEventListener("click", () => {
    mostrarPagina("relatorio");
    renderRelatorio();
  });

  document.getElementById("btnVoltarHomeFromInserir").addEventListener("click", () => {
    mostrarPagina("home");
  });

  document.getElementById("btnVoltarHomeFromRelatorio").addEventListener("click", () => {
    mostrarPagina("home");
  });

  // Campo condicional de viagem (Inserir)
  document.getElementById("selectViagem").addEventListener("change", (e) => {
    const grp = document.getElementById("viagemDetalheGroup");
    if (e.target.value === "Sim") {
      grp.classList.remove("hidden");
    } else {
      grp.classList.add("hidden");
      document.getElementById("inputViagemDetalhe").value = "";
    }
  });

  // Campo condicional de viagem (Editar)
  document.getElementById("editViagem").addEventListener("change", (e) => {
    const grp = document.getElementById("editViagemDetalheGroup");
    if (e.target.value === "Sim") {
      grp.classList.remove("hidden");
    } else {
      grp.classList.add("hidden");
      document.getElementById("editViagemDetalhe").value = "";
    }
  });

  // Máscara simples dd/mm/aaaa
  ["inputData", "editData"].forEach((id) => {
    document.getElementById(id).addEventListener("input", (e) => {
      let v = e.target.value.replace(/\D/g, "").slice(0, 8);
      if (v.length > 4) {
        v = `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`;
      } else if (v.length > 2) {
        v = `${v.slice(0, 2)}/${v.slice(2)}`;
      }
      e.target.value = v;
    });
  });

  // Submit Novo Registro
  document.getElementById("formRegistro").addEventListener("submit", handleSalvarRegistro);

  // Modal Inserir Saldo
  document.getElementById("btnAbrirModalSaldo").addEventListener("click", () => {
    document.getElementById("inputValorSaldo").value = "";
    abrirModal("modalSaldo");
  });

  document.getElementById("formSaldo").addEventListener("submit", handleInserirSaldo);

  // Fechar modais
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => fecharModal(btn.dataset.closeModal));
  });

  // Seletor de mês e Fechar Mês
  document.getElementById("selectMesAno").addEventListener("change", (e) => {
    state.mesSelecionado = e.target.value;
    renderRelatorio();
  });

  document.getElementById("btnMesAnterior").addEventListener("click", () => navegarMes(-1));
  document.getElementById("btnMesProximo").addEventListener("click", () => navegarMes(1));
  document.getElementById("btnFecharMes").addEventListener("click", handleFecharOuReabrirMes);

  // Ações no Modal de Detalhes
  document.getElementById("btnEditarRegistro").addEventListener("click", ativarModoEdicao);
  document.getElementById("btnCancelarEdicao").addEventListener("click", desativarModoEdicao);
  document.getElementById("formEditarRegistro").addEventListener("submit", handleSalvarEdicao);
  document.getElementById("btnExcluirRegistro").addEventListener("click", handleExcluirRegistro);
}

function mostrarPagina(nome) {
  Object.values(pages).forEach((p) => p.classList.remove("active"));
  pages[nome].classList.add("active");
}

function abrirModal(id) {
  document.getElementById(id).classList.remove("hidden");
}

function fecharModal(id) {
  document.getElementById(id).classList.add("hidden");
}

function showStatus(msg, tipo = "info") {
  statusBanner.textContent = msg;
  statusBanner.className = `status-banner ${tipo}`;
  statusBanner.classList.remove("hidden");
  clearTimeout(showStatus._timer);
  showStatus._timer = setTimeout(() => {
    statusBanner.classList.add("hidden");
  }, 4000);
}

function getHojeFormatado() {
  const hoje = new Date();
  const dd = String(hoje.getDate()).padStart(2, "0");
  const mm = String(hoje.getMonth() + 1).padStart(2, "0");
  const aaaa = hoje.getFullYear();
  return `${dd}/${mm}/${aaaa}`;
}

function getMesAtualFormatado() {
  const hoje = new Date();
  const mm = String(hoje.getMonth() + 1).padStart(2, "0");
  const aaaa = hoje.getFullYear();
  return `${mm}/${aaaa}`;
}

function setDataHojeNoFormulario() {
  document.getElementById("inputData").value = getHojeFormatado();
}

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function parseDataBR(dataStr) {
  // Aceita dd/mm/aaaa ou dd/mm/aa
  const partes = String(dataStr || "").trim().split("/");
  if (partes.length !== 3) return null;
  const dia = parseInt(partes[0], 10);
  const mes = parseInt(partes[1], 10);
  let ano = parseInt(partes[2], 10);
  if (partes[2].length === 2) {
    ano = ano >= 70 ? 1900 + ano : 2000 + ano;
  }
  if (!dia || !mes || !ano || mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const dataObj = new Date(ano, mes - 1, dia);
  if (
    dataObj.getFullYear() !== ano ||
    dataObj.getMonth() !== mes - 1 ||
    dataObj.getDate() !== dia
  ) {
    return null;
  }
  return {
    date: dataObj,
    dd: String(dia).padStart(2, "0"),
    mm: String(mes).padStart(2, "0"),
    aaaa: String(ano),
    dataPadrao: `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`,
    mesAno: `${String(mes).padStart(2, "0")}/${ano}`,
    timestamp: dataObj.getTime()
  };
}

function signedValor(item) {
  const v = Math.abs(Number(item.valor) || 0);
  return item.tipo === "Saída" ? -v : v;
}

// Comunicação com o Apps Script
async function carregarDadosDaPlanilha() {
  try {
    showStatus("Sincronizando com a planilha...", "info");
    const resp = await fetch(API_URL);
    const json = await resp.json();

    state.lancamentos = Array.isArray(json.lancamentos) ? json.lancamentos : [];
    state.fechamentos = Array.isArray(json.fechamentos) ? json.fechamentos : [];

    if (!state.mesSelecionado) {
      state.mesSelecionado = getMesAtualFormatado();
    }

    showStatus("Dados sincronizados.", "success");
    if (pages.relatorio.classList.contains("active")) {
      renderRelatorio();
    }
  } catch (err) {
    console.error(err);
    showStatus("Erro ao carregar dados da planilha.", "error");
  }
}

async function enviarPost(payload) {
  const resp = await fetch(API_URL, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return await resp.json();
}

// Novo Registro
async function handleSalvarRegistro(e) {
  e.preventDefault();

  const dataInfo = parseDataBR(document.getElementById("inputData").value);
  if (!dataInfo) {
    showStatus("Data inválida. Use o formato dd/mm/aaaa.", "error");
    return;
  }

  const valor = parseFloat(document.getElementById("inputValor").value);
  if (isNaN(valor) || valor <= 0) {
    showStatus("Informe um valor maior que zero.", "error");
    return;
  }

  const tipo = document.getElementById("selectTipo").value;
  const usaViagem = document.getElementById("selectViagem").value;
  const detalheViagem = document.getElementById("inputViagemDetalhe").value.trim();
  const viagem = usaViagem === "Sim" ? (detalheViagem || "Sim") : "Não";
  const descricao = document.getElementById("inputDescricao").value.trim();
  const observacoes = document.getElementById("inputObservacoes").value.trim();

  const novoItem = {
    id: String(Date.now()),
    data: dataInfo.dataPadrao,
    tipo,
    valor,
    viagem,
    descricao,
    observacoes,
    origem: "Registro"
  };

  const btn = document.getElementById("btnSalvarRegistro");
  btn.disabled = true;

  try {
    const res = await enviarPost({ acao: "criar", ...novoItem });
    if (res.status === "success") {
      state.lancamentos.push(novoItem);
      document.getElementById("formRegistro").reset();
      document.getElementById("viagemDetalheGroup").classList.add("hidden");
      setDataHojeNoFormulario();
      showStatus("Registro salvo com sucesso!", "success");
    } else {
      showStatus("Falha ao salvar registro.", "error");
    }
  } catch (err) {
    console.error(err);
    showStatus("Erro de conexão ao salvar.", "error");
  } finally {
    btn.disabled = false;
  }
}

// Inserir Saldo rápido (apenas valor positivo)
async function handleInserirSaldo(e) {
  e.preventDefault();
  const valor = parseFloat(document.getElementById("inputValorSaldo").value);
  if (isNaN(valor) || valor <= 0) {
    showStatus("Insira um valor positivo válido.", "error");
    return;
  }

  const itemSaldo = {
    id: String(Date.now()),
    data: getHojeFormatado(),
    tipo: "Entrada",
    valor: Math.abs(valor),
    viagem: "Não",
    descricao: "Saldo Inserido",
    observacoes: "",
    origem: "Saldo"
  };

  try {
    const res = await enviarPost({ acao: "criar", ...itemSaldo });
    if (res.status === "success") {
      state.lancamentos.push(itemSaldo);
      fecharModal("modalSaldo");
      showStatus("Saldo inserido no caixa!", "success");
      if (pages.relatorio.classList.contains("active")) {
        renderRelatorio();
      }
    } else {
      showStatus("Erro ao inserir saldo.", "error");
    }
  } catch (err) {
    console.error(err);
    showStatus("Erro de conexão ao inserir saldo.", "error");
  }
}

// Ordenação e Cálculos na Máquina
function getLancamentosOrdenados() {
  return [...state.lancamentos]
    .map((item) => {
      const parsed = parseDataBR(item.data);
      return {
        ...item,
        data: parsed ? parsed.dataPadrao : item.data,
        _ts: parsed ? parsed.timestamp : 0,
        _mesAno: parsed ? parsed.mesAno : ""
      };
    })
    .sort((a, b) => a._ts - b._ts);
}

function popularSeletorMeses(ordenados) {
  const select = document.getElementById("selectMesAno");
  const mesesSet = new Set([getMesAtualFormatado()]);

  ordenados.forEach((item) => {
    if (item._mesAno) mesesSet.add(item._mesAno);
  });

  state.fechamentos.forEach((f) => {
    if (f.mesAno) mesesSet.add(f.mesAno);
  });

  const mesesOrdenados = Array.from(mesesSet).sort((a, b) => {
    const [m1, a1] = a.split("/").map(Number);
    const [m2, a2] = b.split("/").map(Number);
    return a1 !== a2 ? a1 - a2 : m1 - m2;
  });

  if (!state.mesSelecionado || !mesesOrdenados.includes(state.mesSelecionado)) {
    state.mesSelecionado = getMesAtualFormatado();
  }

  select.innerHTML = "";
  mesesOrdenados.forEach((mesAno) => {
    const [mm, aaaa] = mesAno.split("/");
    const dataRef = new Date(Number(aaaa), Number(mm) - 1, 1);
    const nomeMes = dataRef.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    const option = document.createElement("option");
    option.value = mesAno;
    option.textContent = `${nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)} (${mesAno})`;
    if (mesAno === state.mesSelecionado) {
      option.selected = true;
    }
    select.appendChild(option);
  });
}

function navegarMes(direcao) {
  const select = document.getElementById("selectMesAno");
  const idx = select.selectedIndex;
  const novoIdx = idx + direcao;
  if (novoIdx >= 0 && novoIdx < select.options.length) {
    select.selectedIndex = novoIdx;
    state.mesSelecionado = select.value;
    renderRelatorio();
  }
}

function isMesFechado(mesAno) {
  return state.fechamentos.some((f) => f.mesAno === mesAno);
}

function renderRelatorio() {
  const ordenados = getLancamentosOrdenados();
  popularSeletorMeses(ordenados);

  // 1. Saldo Atual (soma de todos os registros existentes na base única)
  const saldoAtual = ordenados.reduce((acc, item) => acc + signedValor(item), 0);
  const saldoAtualEl = document.getElementById("saldoAtualValor");
  saldoAtualEl.textContent = formatarMoeda(saldoAtual);
  saldoAtualEl.className = `saldo-valor ${saldoAtual < 0 ? "text-saida" : "text-entrada"}`;

  // 2. Separa registros anteriores ao mês selecionado vs. registros do mês selecionado
  const mesAtualVisao = state.mesSelecionado;
  const [mmSel, aaaaSel] = mesAtualVisao.split("/").map(Number);
  const inicioMesTs = new Date(aaaaSel, mmSel - 1, 1).getTime();

  let saldoAnterior = 0;
  const itensDoMes = [];

  ordenados.forEach((item) => {
    if (item._ts < inicioMesTs) {
      saldoAnterior += signedValor(item);
    } else if (item._mesAno === mesAtualVisao) {
      itensDoMes.push(item);
    }
  });

  const saldoAntEl = document.getElementById("saldoAnteriorValor");
  saldoAntEl.textContent = formatarMoeda(saldoAnterior);
  saldoAntEl.className = saldoAnterior < 0 ? "text-saida" : "";

  // 3. Status de mês fechado
  const fechado = isMesFechado(mesAtualVisao);
  const badgeFechado = document.getElementById("badgeMesFechado");
  const btnFecharMes = document.getElementById("btnFecharMes");
  const resumoCard = document.getElementById("resumoMesCard");

  if (fechado) {
    badgeFechado.classList.remove("hidden");
    btnFecharMes.textContent = "Reabrir Mês";
  } else {
    badgeFechado.classList.add("hidden");
    btnFecharMes.textContent = "Fechar Mês";
  }

  // 4. Agrupa por dia e calcula o saldo final de cada dia
  const container = document.getElementById("extratoContainer");
  container.innerHTML = "";

  if (itensDoMes.length === 0) {
    container.innerHTML = `<p class="empty-state">Nenhum lançamento em ${mesAtualVisao}.</p>`;
  } else {
    const gruposPorDia = new Map();
    itensDoMes.forEach((item) => {
      if (!gruposPorDia.has(item.data)) {
        gruposPorDia.set(item.data, []);
      }
      gruposPorDia.get(item.data).push(item);
    });

    let saldoAcumulado = saldoAnterior;

    gruposPorDia.forEach((listaDia, dataDia) => {
      const movDia = listaDia.reduce((acc, it) => acc + signedValor(it), 0);
      saldoAcumulado += movDia;

      const bloco = document.createElement("div");
      bloco.className = "dia-bloco";

      const header = document.createElement("div");
      header.className = "dia-header";
      header.innerHTML = `
        <span class="dia-data">${dataDia}</span>
        <span class="dia-saldo">Saldo do dia: ${formatarMoeda(saldoAcumulado)}</span>
      `;
      bloco.appendChild(header);

      const tableWrap = document.createElement("div");
      tableWrap.className = "extrato-table-wrap";

      const table = document.createElement("table");
      table.className = "extrato-table";
      table.innerHTML = `
        <thead>
          <tr>
            <th>Data</th>
            <th>Valor</th>
            <th>Tipo</th>
            <th>Descrição</th>
          </tr>
        </thead>
        <tbody></tbody>
      `;

      const tbody = table.querySelector("tbody");
      listaDia.forEach((item) => {
        const tr = document.createElement("tr");
        tr.className = "extrato-row";
        const isSaida = item.tipo === "Saída";
        const resumoDesc = item.descricao.length > 28
          ? `${item.descricao.slice(0, 28)}…`
          : item.descricao;

        tr.innerHTML = `
          <td>${item.data}</td>
          <td class="${isSaida ? "text-saida" : "text-entrada"}">${isSaida ? "-" : "+"}${formatarMoeda(item.valor)}</td>
          <td>${item.tipo}</td>
          <td class="col-desc">${escapeHTML(resumoDesc)}</td>
        `;
        tr.addEventListener("click", () => abrirModalDetalhe(item, fechado));
        tbody.appendChild(tr);
      });

      tableWrap.appendChild(table);
      bloco.appendChild(tableWrap);
      container.appendChild(bloco);
    });
  }

  // 5. Resumo do mês (exibido quando fechado)
  if (fechado) {
    let totalEntradas = 0;
    let totalSaidas = 0;
    itensDoMes.forEach((item) => {
      const v = Math.abs(Number(item.valor) || 0);
      if (item.tipo === "Saída") totalSaidas += v;
      else totalEntradas += v;
    });
    const saldoFinalMes = saldoAnterior + totalEntradas - totalSaidas;

    document.getElementById("resumoMesLabel").textContent = mesAtualVisao;
    document.getElementById("resumoEntradas").textContent = formatarMoeda(totalEntradas);
    document.getElementById("resumoSaidas").textContent = formatarMoeda(totalSaidas);
    document.getElementById("resumoSaldoFinal").textContent = formatarMoeda(saldoFinalMes);
    resumoCard.classList.remove("hidden");
  } else {
    resumoCard.classList.add("hidden");
  }
}

// Modal de Detalhes, Edição e Exclusão
function abrirModalDetalhe(item, mesBloqueado) {
  state.registroSelecionado = item;
  desativarModoEdicao();

  document.getElementById("detData").textContent = item.data;
  document.getElementById("detTipo").textContent = item.tipo;
  document.getElementById("detValor").textContent = formatarMoeda(item.valor);
  document.getElementById("detViagem").textContent = item.viagem || "Não";
  document.getElementById("detDescricao").textContent = item.descricao || "-";
  document.getElementById("detObservacoes").textContent = item.observacoes || "-";

  const acoesDiv = document.getElementById("detalheAcoes");
  const avisoBloqueado = document.getElementById("avisoMesBloqueado");

  if (mesBloqueado) {
    acoesDiv.classList.add("hidden");
    avisoBloqueado.classList.remove("hidden");
  } else {
    acoesDiv.classList.remove("hidden");
    avisoBloqueado.classList.add("hidden");
  }

  abrirModal("modalDetalhe");
}

function ativarModoEdicao() {
  const item = state.registroSelecionado;
  if (!item) return;

  document.getElementById("detalheViewMode").classList.add("hidden");
  const form = document.getElementById("formEditarRegistro");
  form.classList.remove("hidden");

  document.getElementById("editId").value = item.id;
  document.getElementById("editData").value = item.data;
  document.getElementById("editValor").value = item.valor;
  document.getElementById("editTipo").value = item.tipo;

  const temViagem = item.viagem && item.viagem !== "Não";
  document.getElementById("editViagem").value = temViagem ? "Sim" : "Não";
  const grpViagem = document.getElementById("editViagemDetalheGroup");
  if (temViagem) {
    grpViagem.classList.remove("hidden");
    document.getElementById("editViagemDetalhe").value = item.viagem === "Sim" ? "" : item.viagem;
  } else {
    grpViagem.classList.add("hidden");
    document.getElementById("editViagemDetalhe").value = "";
  }

  document.getElementById("editDescricao").value = item.descricao || "";
  document.getElementById("editObservacoes").value = item.observacoes || "";
}

function desativarModoEdicao() {
  document.getElementById("formEditarRegistro").classList.add("hidden");
  document.getElementById("detalheViewMode").classList.remove("hidden");
}

async function handleSalvarEdicao(e) {
  e.preventDefault();
  const dataInfo = parseDataBR(document.getElementById("editData").value);
  if (!dataInfo) {
    showStatus("Data inválida. Use dd/mm/aaaa.", "error");
    return;
  }

  const valor = parseFloat(document.getElementById("editValor").value);
  if (isNaN(valor) || valor <= 0) {
    showStatus("Valor deve ser maior que zero.", "error");
    return;
  }

  const id = document.getElementById("editId").value;
  const tipo = document.getElementById("editTipo").value;
  const usaViagem = document.getElementById("editViagem").value;
  const detViagem = document.getElementById("editViagemDetalhe").value.trim();
  const viagem = usaViagem === "Sim" ? (detViagem || "Sim") : "Não";
  const descricao = document.getElementById("editDescricao").value.trim();
  const observacoes = document.getElementById("editObservacoes").value.trim();

  try {
    const res = await enviarPost({
      acao: "editar",
      id,
      data: dataInfo.dataPadrao,
      tipo,
      valor,
      viagem,
      descricao,
      observacoes
    });

    if (res.status === "success") {
      state.lancamentos = state.lancamentos.map((it) =>
        String(it.id) === String(id)
          ? { ...it, data: dataInfo.dataPadrao, tipo, valor, viagem, descricao, observacoes }
          : it
      );
      fecharModal("modalDetalhe");
      renderRelatorio();
      showStatus("Registro atualizado!", "success");
    } else {
      showStatus("Erro ao atualizar registro.", "error");
    }
  } catch (err) {
    console.error(err);
    showStatus("Erro de conexão ao atualizar.", "error");
  }
}

async function handleExcluirRegistro() {
  const item = state.registroSelecionado;
  if (!item) return;

  if (!confirm("Deseja realmente excluir este lançamento?")) return;

  try {
    const res = await enviarPost({ acao: "excluir", id: item.id });
    if (res.status === "success") {
      state.lancamentos = state.lancamentos.filter((it) => String(it.id) !== String(item.id));
      fecharModal("modalDetalhe");
      renderRelatorio();
      showStatus("Registro excluído.", "success");
    } else {
      showStatus("Erro ao excluir registro.", "error");
    }
  } catch (err) {
    console.error(err);
    showStatus("Erro de conexão ao excluir.", "error");
  }
}

// Fechar / Reabrir Mês
async function handleFecharOuReabrirMes() {
  const mesAno = state.mesSelecionado;
  if (!mesAno) return;

  const fechado = isMesFechado(mesAno);

  if (fechado) {
    if (!confirm(`Reabrir o mês ${mesAno}?`)) return;
    try {
      const res = await enviarPost({ acao: "reabrir_mes", mesAno });
      if (res.status === "success") {
        state.fechamentos = state.fechamentos.filter((f) => f.mesAno !== mesAno);
        renderRelatorio();
        showStatus(`Mês ${mesAno} reaberto.`, "success");
      }
    } catch (err) {
      console.error(err);
      showStatus("Erro ao reabrir mês.", "error");
    }
    return;
  }

  if (!confirm(`Fechar o caixa do mês ${mesAno}?`)) return;

  const ordenados = getLancamentosOrdenados();
  const [mmSel, aaaaSel] = mesAno.split("/").map(Number);
  const inicioMesTs = new Date(aaaaSel, mmSel - 1, 1).getTime();

  let saldoAnterior = 0;
  let totalEntradas = 0;
  let totalSaidas = 0;

  ordenados.forEach((item) => {
    if (item._ts < inicioMesTs) {
      saldoAnterior += signedValor(item);
    } else if (item._mesAno === mesAno) {
      const v = Math.abs(Number(item.valor) || 0);
      if (item.tipo === "Saída") totalSaidas += v;
      else totalEntradas += v;
    }
  });

  const saldoFinal = saldoAnterior + totalEntradas - totalSaidas;
  const payload = {
    acao: "fechar_mes",
    mesAno,
    totalEntradas,
    totalSaidas,
    saldoFinal,
    dataFechamento: new Date().toLocaleString("pt-BR")
  };

  try {
    const res = await enviarPost(payload);
    if (res.status === "success") {
      state.fechamentos = state.fechamentos.filter((f) => f.mesAno !== mesAno);
      state.fechamentos.push(payload);
      renderRelatorio();
      showStatus(`Mês ${mesAno} fechado com sucesso!`, "success");
    } else {
      showStatus("Erro ao fechar mês.", "error");
    }
  } catch (err) {
    console.error(err);
    showStatus("Erro de conexão ao fechar mês.", "error");
  }
}

function escapeHTML(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}