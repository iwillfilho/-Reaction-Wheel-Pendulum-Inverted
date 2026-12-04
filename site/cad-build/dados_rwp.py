"""Exporta do repositório (a pasta acima de site/) tudo o que o site mostra: parâmetros,
ganhos das três leis, polos, comparação, robustez, curvas da simulação em Python,
pinagem, massas do CAD e constantes do firmware.

Uso (pelo npm run dados, ou direto):
    ../../.venv/bin/python dados_rwp.py [medidas.json]

Saída: ../public/dados/projeto.json
"""
from __future__ import annotations

import json
import math
import re
import sys
from dataclasses import asdict
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RWP = (AQUI / "../..").resolve()
sys.path.insert(0, str(RWP))

import numpy as np  # noqa: E402

from sim import controlador as C  # noqa: E402
from sim.controlador import LEIS, com_lei, discretizar, discretizar_lqi, projetar  # noqa: E402
from sim.export_gains import THETA_BATENTE, THETA_CORTE, THETA_DOT_ENGATE, THETA_ENGATE, VBUS_MAX, VBUS_MIN  # noqa: E402
from sim.lqr_design import NOMES_LEIS, VARIACOES, variar  # noqa: E402
from sim.model import Planta  # noqa: E402
from sim.params import NOMINAL as p  # noqa: E402
from sim.simulacao import Sensores, inclinacao_maxima, simular  # noqa: E402

RPM = 60.0 / (2.0 * math.pi)
SAIDA = AQUI / "../public/dados/projeto.json"


def serie(r, passo: int = 10) -> dict:
    """Curvas de uma simulação, uma amostra a cada `passo` períodos."""
    s = slice(None, None, passo)
    return {
        "t": np.round(r.t[s], 4).tolist(),
        "theta": np.round(np.degrees(r.theta[s]), 4).tolist(),
        "rpm": np.round(r.omega[s] * RPM, 2).tolist(),
        "u": np.round(r.u[s], 3).tolist(),
        "i": np.round(r.i[s], 3).tolist(),
        "ref": np.round(np.degrees(r.trim[s]), 4).tolist(),
        "caiu": bool(r.caiu),
    }


def polos_s(Ad, Bd, K) -> list[list[float]]:
    z = np.linalg.eigvals(Ad - Bd @ K).astype(complex)
    s = np.log(z) / p.ts
    return [[float(v.real), float(v.imag)] for v in sorted(s, key=lambda v: v.real)]


def pinagem() -> list[dict]:
    doc = (RWP / "docs/ligacoes.md").read_text(encoding="utf-8")
    linhas = re.findall(r"^\|\s*\*\*(P[ABC]\d+)\*\*\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|", doc, flags=re.M)
    limpa = lambda s: s.replace("`", "")  # noqa: E731
    return [{"pino": a, "funcao": limpa(b), "liga": limpa(c), "obs": limpa(d)} for a, b, c, d in linhas]


def constantes_firmware() -> dict:
    """Tempos da máquina de estados, lidos de rwp_control.c."""
    src = (RWP / "firmware/lib/control/rwp_control.c").read_text(encoding="utf-8")
    out = {}
    for nome, val in re.findall(r"#define\s+(T_[A-Z_]+|CALIB_MOTION_MAX|W_STOPPED)\s+([0-9.]+)f?", src):
        out[nome] = float(val)
    return out


def main() -> None:
    g = projetar(p)
    pl = Planta(p)
    A, B = pl.linear()
    Ad, Bd = discretizar(p)
    Ad4, Bd4 = discretizar_lqi(p)
    m, r = p.motor, p.roda

    print("simulando as três leis...", flush=True)
    leis = {}
    for lei in LEIS:
        gl = com_lei(g, lei)
        vies = simular(p, gl, theta0=0.0, T=20.0, sensores=Sensores(vies_angulo=math.radians(2.0)), semente=3)
        pet = simular(p, gl, theta0=0.0, T=4.0, disturbios=[(0.5, 2.0)], semente=2)
        solto = simular(p, gl, theta0=math.radians(8.0), T=4.0, semente=1)
        rob = []
        for nome, f in VARIACOES.items():
            rr = simular(p, gl, theta0=math.radians(5.0), T=6.0, planta=variar(p, f), semente=1)
            fim = slice(-2000, None)
            rob.append({
                "caso": nome,
                "ok": bool((not rr.caiu) and rr.acomodou(tol_theta=math.radians(1.5), tol_thd=0.5)),
                "rms": float(np.degrees(np.sqrt(np.mean(rr.theta[fim] ** 2)))),
                "pico_rpm": float(rr.omega_pico * RPM),
            })
        w10 = float(np.mean(vies.omega[9500:10500])) * RPM
        leis[lei] = {
            "nome": NOMES_LEIS[lei],
            "theta_max": math.degrees(inclinacao_maxima(p, gl)),
            "roda_10s_rpm": w10,
            "voltas": float(np.trapezoid(vies.omega, vies.t)) / (2 * math.pi),
            "pico_solto_rpm": float(solto.omega_pico * RPM),
            "robustez": rob,
            "curvas": {"vies2": serie(vies, 20), "peteleco": serie(pet, 5), "solto8": serie(solto, 5)},
        }
        print(f"  {lei}: ok", flush=True)

    sem_malha = simular(p, C.replace(com_lei(g, "pid"), kw=0.0, kwi=0.0), theta0=0.0, T=15.0,
                        sensores=Sensores(vies_angulo=math.radians(2.0)), semente=3)
    sem_trim = simular(p, C.replace(g, trim_ganho=0.0), theta0=0.0, T=20.0,
                       sensores=Sensores(vies_angulo=math.radians(2.0)), semente=3)

    medidas = {}
    if len(sys.argv) > 1 and Path(sys.argv[1]).exists():
        medidas = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))

    dados = {
        "fonte": "rwp/sim/params.py (gerado por site/cad-build/dados_rwp.py)",
        "motor": {**asdict(m), "ke": m.ke, "kt": m.kt, "tau_c": m.tau_c, "b": m.b, "b_lin": m.b_lin, "w0": m.w0},
        "roda": {**asdict(r), "massa": p.m_w, "massa_impressa": r.massa_impressa, "inercia": r.inercia,
                 "cpr": r.cpr, "r_ext": r.r_ext, "r_aleta": r.r_aleta, "r_aro_int": r.r_aro_int,
                 "pecas": [{"massa": a, "inercia": b} for a, b in r._pecas()]},
        "pendulo": {
            "l_w": p.l_w, "m_braco": p.m_braco, "frac_cm_braco": p.frac_cm_braco, "m_extras": p.m_extras,
            "l_extras": p.l_extras, "b_p": p.b_p, "v_bus": p.v_bus, "u_frac": p.u_frac, "i_max": p.i_max,
            "w_max": p.w_max, "ts": p.ts, "I_w": p.I_w, "J": p.J, "Mgl": p.Mgl, "massa_total": p.massa_total,
            "u_max": p.u_max, "tau_max": p.tau_max, "theta_max_estatico": math.degrees(p.theta_max_estatico),
            "polo_instavel": math.sqrt(p.Mgl / p.J),
        },
        "linear": {"A": A.tolist(), "B": B.ravel().tolist(), "polos_ma": sorted(np.linalg.eigvals(A).real.tolist())},
        "pesos": {"theta_graus": math.degrees(C.DESVIO_THETA), "theta_dot": C.DESVIO_THETA_DOT,
                  "omega": C.DESVIO_OMEGA, "u": C.DESVIO_U, "phi_voltas": C.DESVIO_PHI / (2 * math.pi)},
        "ganhos": {k: v for k, v in asdict(g).items()},
        "pid_polo": C.PID_POLO,
        "tau_trim": C.TAU_TRIM,
        "polos": {"lqr": polos_s(Ad, Bd, g.K), "lqi": polos_s(Ad4, Bd4, g.KI)},
        "firmware": {
            "theta_corte": math.degrees(THETA_CORTE), "theta_batente": math.degrees(THETA_BATENTE),
            "theta_engate": math.degrees(THETA_ENGATE), "thetadot_engate": THETA_DOT_ENGATE,
            "vbus_min": VBUS_MIN, "vbus_max": VBUS_MAX, "manual_duty_max": 0.45, **constantes_firmware(),
        },
        "leis": leis,
        "pid_so_theta": {"caiu": bool(sem_malha.caiu), "pico_rpm": float(sem_malha.omega_pico * RPM),
                         "curva": serie(sem_malha, 20)},
        "lqr_sem_trim": {"roda_fim_rpm": float(np.mean(sem_trim.omega[-2000:]) * RPM), "curva": serie(sem_trim, 20)},
        "sensores": {k: (math.degrees(v) if "giro" in k or "acel" in k or "angulo" in k else v)
                     for k, v in asdict(Sensores()).items()},
        "variacoes": {k: v for k, v in VARIACOES.items()},
        "pinagem": pinagem(),
        "cad": {"massas": json.loads((RWP / "cad/stl/massas.json").read_text(encoding="utf-8")), "medidas": medidas},
    }
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"gerado: {SAIDA.resolve().relative_to(AQUI.parent.parent)} ({SAIDA.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
