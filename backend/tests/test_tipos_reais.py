"""Classificação de tipos e serviços contra os valores REAIS de `tipo_unidade` do portal (diagnóstico de 29/11/2026:
1.051 linhas -> 333 unidades, com a taxonomia "código|nome"). Os nomes das unidades abaixo são inventados."""
import pytest

from app.config import Settings
from app.normalize import normalize_records, resolve_unit_type

from .conftest import row

CFG = Settings(_env_file=None)
GENERIC = "Centro de Saúde"


def one(tipo, nome="Unidade Beira Mar", cnes=2600001, **kw):
    units, diag = normalize_records([row(tipo_unidade=tipo, nome_oficial=nome, cnes=cnes, endereco="Rua A, 1", bairro="Boa Vista",
                                         tipo_servico="", especialidade="", latitude=-8.05, longitude=-34.9, **kw)], CFG)
    return units[0], diag


@pytest.mark.parametrize("tipo, esperado, servicos", [
    ("10|Hospitais", "Hospital", []),                                                    # plural: antes caía em "Centro de Saúde"
    ("2.1|Unidades Básicas de Saúde", "UBS", ["Atenção Básica"]),                         # plural
    ("6.3|Centros de Referência", "Centro Especializado", []),
    ("6.3.1|Centros de Referência para hipertensão e diabetes", "Centro Especializado", ["Doenças Crônicas", "Hipertensão e Diabetes"]),
    ("6.3.2|Centro de Testagem e Aconselhamento em DST/AIDS - CTA", "Centro Especializado", []),
    ("6.3.5|Centro de Referência em Saúde do Trabalhador", "Centro Especializado", []),
    ("6.2.2|Central de Reabilitação", "Centro Especializado", ["Reabilitação"]),
    ("6.2.5|Núcleo de Desenvolvimento Infantil (NDI)", "Centro Especializado", ["Saúde da Criança"]),
    ("6.5|Serviço de Apoio Diagnóstico e Terapêutico (SADT)", "Centro Especializado", ["Exames"]),
])
def test_categorias_reais_com_tipo_proprio(tipo, esperado, servicos):
    unit, diag = one(tipo)
    assert unit["type"] == esperado
    assert not diag["unmapped_type_values"]
    for s in servicos:
        assert s in unit["services"], (tipo, s, unit["services"])


@pytest.mark.parametrize("tipo, servicos", [
    ("5.5|Unidades de Vacinação - Influenza", ["Vacinação"]),
    ("3|Farmácias da Família", ["Farmácia"]),
    ("4.3|Serviço Odontológico de Urgência", ["Saúde Bucal", "Urgência"]),
    ("6.3.3|Centro de Atendimento a mulher vítima de violência", ["Saúde da Mulher"]),
])
def test_categorias_sem_tipo_proprio_ficam_genericas_mas_ganham_servico_pelo_nome_da_categoria(tipo, servicos):
    unit, diag = one(tipo)
    assert unit["type"] == GENERIC and tipo in diag["unmapped_type_values"]
    for s in servicos:
        assert s in unit["services"]


@pytest.mark.parametrize("tipo", [
    "15.1|Aqui Tem Camisinha", "15.2|Testagem", "2.3|Consultório na Rua", "2.4|Programa Mãe Coruja",
    "2.5|Unidades de Cuidados Integrais", "12|Vigilância Zoonoses", "13.2|Centro de Orientação ao Viajante",
    "16|Insuficiência Respiratória", "6.4|Ambulatórios",
])
def test_categorias_que_pedem_decisao_ficam_visiveis_no_diagnostico_com_amostra_de_nomes(tipo):
    unit, diag = one(tipo, nome="Ponto Exemplo")
    assert unit["type"] == GENERIC
    assert diag["unmapped_type_values"][tipo] == 1
    assert diag["unmapped_type_samples"][tipo] == ["Ponto Exemplo"]


def test_amostras_sao_no_maximo_tres_por_categoria():
    records = [row(tipo_unidade="15.1|Aqui Tem Camisinha", nome_oficial=f"Ponto {i}", cnes=2700000 + i, endereco="Rua A, 1",
                   bairro="B", latitude=-8.05, longitude=-34.9) for i in range(10)]
    _, diag = normalize_records(records, CFG)
    assert diag["unmapped_type_values"]["15.1|Aqui Tem Camisinha"] == 10
    assert diag["unmapped_type_samples"]["15.1|Aqui Tem Camisinha"] == ["Ponto 0", "Ponto 1", "Ponto 2"]


def test_conselhos_de_saude_nao_sao_unidade_de_atendimento_e_ficam_de_fora_por_padrao():
    units, diag = normalize_records([row(tipo_unidade="13.1|Conselhos de Saúde", nome_oficial="Conselho Distrital", cnes=2800001,
                                         endereco="Rua A", bairro="B", latitude=-8.05, longitude=-34.9)], CFG)
    assert units == [] and diag["rows_skipped_excluded_type"] == 1
    # e continua configurável: quem quiser mostrá-los esvazia a lista de exclusões
    units, _ = normalize_records([row(tipo_unidade="13.1|Conselhos de Saúde", nome_oficial="Conselho Distrital", cnes=2800001,
                                      endereco="Rua A", bairro="B", latitude=-8.05, longitude=-34.9)],
                                 Settings(_env_file=None, exclude_type_patterns="academia da cidade"))
    assert len(units) == 1


def test_tipo_da_unidade_considera_todas_as_linhas_e_nao_so_a_primeira():
    rows = [row(tipo_unidade="15.1|Aqui Tem Camisinha", nome_oficial="Unidade Beira Mar", cnes=2900001, endereco="Rua A", bairro="B", latitude=-8.05, longitude=-34.9),
            row(tipo_unidade="2.1|Unidades Básicas de Saúde", nome_oficial="Unidade Beira Mar", cnes=2900001, endereco="Rua A", bairro="B", latitude=-8.05, longitude=-34.9)]
    units, diag = normalize_records(rows, CFG)
    assert len(units) == 1 and units[0]["type"] == "UBS" and not diag["unmapped_type_values"]
    assert resolve_unit_type([{"tipo_unidade": "x"}], "Nada") == (GENERIC, False)


def test_prioridade_entre_tipos_reconhecidos_segue_a_ordem_das_regras():
    rows = [{"tipo_unidade": "6.5|SADT"}, {"tipo_unidade": "10|Hospitais"}]  # Centro Especializado x Hospital
    assert resolve_unit_type(rows, "Unidade X") == ("Hospital", True)  # Hospital tem prioridade


@pytest.mark.parametrize("lat, lng, corrigida", [
    ("-8.0476123456", "-34.9012345678", False),   # muitas casas decimais: só arredonda (era contado como "corrigida" em 100% das unidades)
    ("-8,0476", "-34,9012", False),               # vírgula decimal é leitura normal, não correção
    (-8.0476, -34.9012, False),
    (8.0476, 34.9012, True),                       # sinal perdido
    (-34.9012, -8.0476, True),                     # latitude e longitude trocadas
])
def test_coords_fixed_conta_so_correcao_de_verdade(lat, lng, corrigida):
    units, diag = normalize_records([row(tipo_unidade="USF", nome_oficial="USF Teste", cnes=2600002, endereco="Rua A", bairro="B",
                                         latitude=lat, longitude=lng)], CFG)
    assert units[0]["lat"] is not None
    assert diag["coords_fixed"] == (1 if corrigida else 0)


def test_exclusao_configuravel_dos_pontos_de_camisinha_e_testagem_sem_atingir_o_cta():
    """Padrão recomendado para esconder os pontos de distribuição/testagem: o da testagem precisa do código "15.2|", senão
    "Centro de Testagem e Aconselhamento (CTA)" (6.3.2, unidade de verdade) também sairia."""
    cfg = Settings(_env_file=None, exclude_type_patterns="academia da cidade,conselhos de saude,aqui tem camisinha,15.2|testagem")
    tipos = ["15.1|Aqui Tem Camisinha", "15.2|Testagem", "6.3.2|Centro de Testagem e Aconselhamento em DST/AIDS - CTA", "2.1|Unidades Básicas de Saúde"]
    records = [row(tipo_unidade=t, nome_oficial=f"Ponto {i}", cnes=3500000 + i, endereco="Rua A", bairro="B", latitude=-8.05, longitude=-34.9)
               for i, t in enumerate(tipos)]
    units, diag = normalize_records(records, cfg)
    assert diag["rows_skipped_excluded_type"] == 2
    assert sorted(u["name"] for u in units) == ["Ponto 2", "Ponto 3"]  # CTA e UBS continuam
