import io
import json
from datetime import datetime
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

CORES = {"VERMELHO": colors.red, "LARANJA": colors.orange, "AMARELO": colors.gold,
         "VERDE": colors.green, "AZUL": colors.blue, "PRETO": colors.black}


def _v(valor, sufixo=""):
    return "-" if valor is None or valor == "" else f"{valor}{sufixo}"


def _data(iso):
    if not iso:
        return "-"
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00")).strftime("%d/%m/%Y %H:%M")
    except ValueError:
        return iso


def _tabela(linhas, larguras=(5 * cm, 11 * cm)):
    t = Table(linhas, colWidths=larguras)
    t.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
        ("BACKGROUND", (0, 0), (0, -1), colors.whitesmoke),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    return t


def gerar_ficha_pdf(ficha: dict, profissional_nome: str) -> bytes:
    """Recebe o JSON do Core e devolve os bytes do PDF."""
    at = ficha.get("atendimento") or {}
    pr = ficha.get("prontuario") or {}
    pe = ficha.get("pessoa") or {}
    est = getSampleStyleSheet()

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm,
                            topMargin=2 * cm, bottomMargin=2 * cm,
                            title="Ficha de Atendimento")
    e = [Paragraph("MedicalField - Ficha de Atendimento", est["Title"]),
         Paragraph(f"Atendimento: {_v(at.get('id'))}", est["Normal"]), Spacer(1, 8)]

    e += [Paragraph("Paciente", est["Heading3"]), _tabela([
        ["Nome", _v(pe.get("nome"))],
        ["CPF", _v(pe.get("cpf"))],
        ["Nascimento", _v(pe.get("dataNascimento"))],
        ["Sexo", _v(pe.get("sexo"))],
        ["Telefone", _v(pe.get("telefone"))],
    ])]

    e += [Paragraph("Prontuário", est["Heading3"]), _tabela([
        ["Tipo sanguíneo", _v(pr.get("tipoSanguineo"))],
        ["Alergias", _v(pr.get("alergias"))],
        ["Condições crônicas", _v(pr.get("condicoesCronicas"))],
        ["Uso contínuo", _v(pr.get("usoContinuo"))],
    ])]

    glasgow = [at.get("glasgowOcular"), at.get("glasgowVerbal"), at.get("glasgowMotora")]
    total = sum(glasgow) if all(g is not None for g in glasgow) else None
    e += [Paragraph("Atendimento", est["Heading3"]), _tabela([
        ["Data/hora", _data(at.get("dataHora"))],
        ["Local", _v(at.get("localDescricao"))],
        ["Queixa principal", _v(at.get("queixaPrincipal"))],
        ["Pressão arterial", f"{_v(at.get('pressaoSistolica'))} x {_v(at.get('pressaoDiastolica'))} mmHg"],
        ["Freq. cardíaca", _v(at.get("freqCardiaca"), " bpm")],
        ["Freq. respiratória", _v(at.get("freqRespiratoria"), " rpm")],
        ["Saturação O2", _v(at.get("saturacaoO2"), " %")],
        ["Temperatura", _v(at.get("temperatura"), " °C")],
        ["Glicemia", _v(at.get("glicemia"), " mg/dL")],
        ["Glasgow", f"{_v(total)} (O{_v(glasgow[0])} V{_v(glasgow[1])} M{_v(glasgow[2])})"],
        ["Triagem", f"{_v(at.get('triagemProtocolo'))} / {_v(at.get('triagemClassificacao'))}"],
        ["Procedimentos", _v(at.get("procedimentos"))],
        ["Destino", _v(at.get("destino"))],
    ])]

    # Cor da triagem
    cor = CORES.get(at.get("triagemClassificacao"))
    if cor:
        e.insert(3, Paragraph(f'<font color="{cor.hexval().replace("0x", "#")}">'
                              f'Classificação: {at.get("triagemClassificacao")}</font>', est["Heading2"]))


    meds = at.get("medicamentosAdministrados") or []
    if isinstance(meds, str):
        meds = json.loads(meds)
    linhas = [["Medicamento (id)", "Dose", "Via", "Horário"]]
    for m in meds:
        linhas.append([_v(m.get("medicamento_id")), f"{_v(m.get('dose'))} {_v(m.get('unidade'))}",
                       _v(m.get("via")), _data(m.get("administrado_em"))])
    if len(linhas) == 1:
        linhas.append(["Nenhum", "-", "-", "-"])
    e += [Paragraph("Medicamentos administrados", est["Heading3"]),
          _tabela(linhas, (4 * cm, 4 * cm, 4 * cm, 4 * cm))]

    e += [Spacer(1, 16),
          Paragraph(f"Profissional: {profissional_nome}", est["Normal"]),
          Paragraph(f"Emitido em {datetime.now().strftime('%d/%m/%Y %H:%M')}", est["Normal"])]

    doc.build(e)
    return buf.getvalue()