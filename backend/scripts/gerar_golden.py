"""Gera frontend/tests/golden.json com a saída do normalizador PYTHON para um conjunto grande de casos de borda.
O teste do frontend (node --test) exige que a versão JavaScript (modo Vercel) produza exatamente o mesmo resultado.
Rode de novo sempre que mudar regras em backend/app/normalize.py:   python scripts/gerar_golden.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import Settings  # noqa: E402
from app.normalize import normalize_records  # noqa: E402
from app.search import public_unit  # noqa: E402
from tests.conftest import SAMPLE, row  # noqa: E402

ROWS = list(SAMPLE) + [
    row(tipo_unidade="SAMU", nome_oficial="Base SAMU Centro", cnes=2500001, endereco="Rua H, 1", bairro="Santo Amaro", tipo_servico="Atendimento móvel de urgência", latitude=-8.0600, longitude=-34.8800),
    row(tipo_unidade="Centro de Atenção Psicossocial", nome_oficial="CAPS AD Esperança", cnes=2500002, endereco="Rua I, 2", bairro="Boa Vista", especialidade="Psicologia; Psiquiatria", latitude="-8,0630", longitude="-34,8830"),
    row(tipo_unidade="Maternidade", nome_oficial="Maternidade Bandeira Filho", cnes=2500003, endereco="Av. J, 3", bairro="Afogados", tipo_servico="Pré-natal de alto risco", especialidade="Obstetrícia", latitude=8.0700, longitude=34.9000),
    row(tipo_unidade="Hospital", nome_oficial="Hospital da Restauração", cnes=2500004, endereco="Av. K, 4", bairro="Derby", tipo_servico="Internação", latitude=-8.0550, longitude=-34.8900),
    row(tipo_unidade="Hospital", nome_oficial="Hospital da Restauração", cnes=2500004, endereco="Av. K, 4", bairro="Derby", tipo_servico="Urgência e emergência", horario="24 horas", como_usar="Procure a recepção.", latitude=-8.0550, longitude=-34.8900),
    row(tipo_unidade="Hospital", nome_oficial="Hospital da Restauração", cnes=2500004, endereco="Av. K, 4", bairro="Derby", tipo_servico="Exames", especialidade="Raio-X, ultrassom", horario="24 horas", como_usar="Procure a recepção.", latitude=-8.0550, longitude=-34.8900),
    row(tipo_unidade="Unidade especializada", nome_oficial="CEO Centro de Especialidades Odontológicas", cnes=2500005, endereco="Rua L, 5", bairro="Casa Amarela", especialidade="Odontologia", latitude=-8.0250, longitude=-34.9150),
    row(tipo_unidade="Unidade especializada", nome_oficial="CER Centro de Reabilitação", cnes=2500006, endereco="Rua M, 6", bairro="Várzea", tipo_servico="Fisioterapia", especialidade="Fonoaudiologia e terapia ocupacional", latitude=-8.0400, longitude=-34.9500),
    row(tipo_unidade="Policlínica", nome_oficial="Policlínica Lessa de Andrade", cnes=2500007, endereco="Rua N, 7", bairro="Madalena", especialidade="Cardiologia", horario="Seg a Sex, 7h às 17h", latitude=-8.0480, longitude=-34.9100),
    row(tipo_unidade="Policlínica", nome_oficial="Policlínica Lessa de Andrade", cnes=2500007, endereco="Rua N, 7", bairro="Madalena", especialidade="Ortopedia e Dermatologia", horario="Sáb, 8h às 12h", latitude=-8.0480, longitude=-34.9100),
    row(tipo_unidade="Posto de saúde", nome_oficial="UBS Planejada", cnes="2400030.0", endereco="Rua O, 8", bairro="Torre", tipo_servico="Planejamento reprodutivo", especialidade="Hipertensão e diabetes; Saúde do idoso", latitude="-8.0450", longitude="-34.9050"),
    row(tipo_unidade="Posto de saúde", nome_oficial="UBS Planejada", cnes="2400030.0", endereco="Rua O, 8", bairro="Torre", tipo_servico="Farmácia - dispensação de medicamentos", especialidade="Curativos; Puericultura; Pediatria", latitude="-8.0450", longitude="-34.9050"),
    row(tipo_unidade="Unidade de Saúde da Família", nome_oficial="USF Sem Cnes", cnes=0, endereco="Rua P, 9", bairro="Ibura", tipo_servico="Saúde da mulher / ginecologia", latitude=-8.1200, longitude=-34.9400),
    row(tipo_unidade="Unidade de Saúde da Família", nome_oficial="USF Sem Cnes", cnes=0, endereco="Rua P, 9", bairro="Ibura", tipo_servico="Saúde da mulher / ginecologia", latitude=-8.1200, longitude=-34.9400),
    row(tipo_unidade="UNIDADE DE PRONTO ATENDIMENTO", nome_oficial="UPA Torrões", cnes=2500008, endereco="Av. Q, 10", bairro="Torrões", tipo_servico="URGÊNCIA", latitude="0", longitude="0"),
    row(tipo_unidade="Hospital", nome_oficial="Hospital Coord. Texto", cnes=2500009, endereco="Rua R", bairro="Z", latitude="abc", longitude=""),
    row(tipo_unidade="Hospital", nome_oficial="   ", cnes=2500010, endereco="Rua S"),
    row(tipo_unidade="Academia da Cidade", nome_oficial="Academia Excluída", cnes=2500011, endereco="Rua T", latitude=-8.0, longitude=-34.9),
    row(tipo_unidade="", nome_oficial="USF Tipo Vazio Pelo Nome", cnes=2500012, endereco="Rua U", bairro="W", latitude=-8.0300, longitude=-34.9300),
    {"Tipo Unidade": "Hospital", "Nome Oficial": "Hospital Chaves Estranhas", "CNES": 2500013, "ENDEREÇO ": "Rua V, 11", "Bairro": "K", "Latitude": -8.0100, "Longitude": -34.9200},
]

# Categorias REAIS de tipo_unidade do portal (diagnóstico de 29/11/2026, taxonomia "código|nome"). Nomes das unidades inventados.
TIPOS_REAIS = [
    "10|Hospitais", "12|Vigilância Zoonoses", "13.1|Conselhos de Saúde", "13.2|Centro de Orientação ao Viajante",
    "15.1|Aqui Tem Camisinha", "15.2|Testagem", "16|Insuficiência Respiratória", "2.1|Unidades Básicas de Saúde",
    "2.3|Consultório na Rua", "2.4|Programa Mãe Coruja", "2.5|Unidades de Cuidados Integrais", "3|Farmácias da Família",
    "4.3|Serviço Odontológico de Urgência", "5.5|Unidades de Vacinação - Influenza", "6.2.2|Central de Reabilitação",
    "6.2.5|Núcleo de Desenvolvimento Infantil (NDI)", "6.3.1|Centros de Referência para hipertensão e diabetes",
    "6.3.2|Centro de Testagem e Aconselhamento em DST/AIDS - CTA", "6.3.3|Centro de Atendimento a mulher vítima de violência",
    "6.3.5|Centro de Referência em Saúde do Trabalhador", "6.3|Centros de Referência", "6.4|Ambulatórios",
    "6.5|Serviço de Apoio Diagnóstico e Terapêutico (SADT)",
]
for i, tipo in enumerate(TIPOS_REAIS):
    ROWS.append(row(tipo_unidade=tipo, nome_oficial=f"Ponto {tipo.split('|')[0]} n{i}", cnes=3100000 + i, endereco=f"Rua Real, {i}",
                    bairro="Boa Vista", tipo_servico="", especialidade="", latitude=-8.0500 - i / 10000, longitude=-34.9000))
# mais de 3 unidades da mesma categoria sem tipo próprio: o diagnóstico guarda só 3 nomes de amostra
for i in range(5):
    ROWS.append(row(tipo_unidade="15.1|Aqui Tem Camisinha", nome_oficial=f"Ponto camisinha {i}", cnes=3200000 + i, endereco=f"Rua C, {i}",
                    bairro="Santo Amaro", tipo_servico="", especialidade="", latitude=-8.0600, longitude=-34.8800))
# a MESMA unidade com categorias diferentes em linhas diferentes: vale o tipo reconhecido (UBS), não o da primeira linha
for tipo in ("15.1|Aqui Tem Camisinha", "2.1|Unidades Básicas de Saúde"):
    ROWS.append(row(tipo_unidade=tipo, nome_oficial="Unidade Beira Mar", cnes=3300001, endereco="Rua M, 1", bairro="Pina",
                    tipo_servico="", especialidade="", latitude=-8.0900, longitude=-34.8800))
# coordenadas: só sinal/ordem trocados contam como "corrigidas"; muitas casas decimais, vírgula e números normais, não
for j, (lat, lng) in enumerate([("-8.0476123456", "-34.9012345678"), ("-8,0476", "-34,9012"), (-8.0476, -34.9012),
                                (8.0476, 34.9012), (-34.9012, -8.0476)]):
    ROWS.append(row(tipo_unidade="USF", nome_oficial=f"USF Coord {j}", cnes=3400000 + j, endereco=f"Rua K, {j}", bairro="Casa Amarela",
                    tipo_servico="", especialidade="", latitude=lat, longitude=lng))

cfg = Settings(_env_file=None)
units, diag = normalize_records(ROWS, cfg)
expected = sorted((public_unit(u) for u in units if u["lat"] is not None), key=lambda u: u["name"])
out = {
    "rows": ROWS,
    "expected_units": expected,
    "expected_diag": {k: diag[k] for k in ("rows", "rows_skipped_no_name", "rows_skipped_excluded_type", "coords_fixed",
                                          "coords_invalid", "unmapped_type_values", "unmapped_type_samples", "units_by_type", "units")},
    "unlocated_ids": sorted(u["id"] for u in units if u["lat"] is None),
}
dest = Path(__file__).resolve().parent.parent.parent / "frontend" / "tests" / "golden.json"
dest.parent.mkdir(parents=True, exist_ok=True)
dest.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"{len(ROWS)} linhas -> {len(units)} unidades ({len(expected)} com coordenada); salvo em {dest}")
print(diag["units_by_type"], diag["unmapped_type_values"])
