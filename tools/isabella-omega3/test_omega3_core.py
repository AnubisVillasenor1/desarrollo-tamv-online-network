import itertools
import unittest

from omega3_core import CATALOGO, EVIDENCIA, Bitacora, Solicitud, decidir

AUT = frozenset({"ana", "beto", "caro"})


def s(accion, ev="E0", ap=(), solicitante="ana"):
    return Solicitud(solicitante, accion, ev, frozenset(ap))


class Pruebas(unittest.TestCase):
    def test_deniega_por_defecto(self):
        self.assertEqual(decidir(s("formatear_disco"), AUT).resultado, "denegar")
        self.assertEqual(decidir(s("responder", "E9"), AUT).resultado, "denegar")
        self.assertEqual(decidir(s("responder", solicitante=""), AUT).resultado, "denegar")

    def test_via_rapida_solo_con_bajo_riesgo_y_evidencia(self):
        self.assertEqual(decidir(s("responder"), AUT).via, "rapida")
        self.assertEqual(decidir(s("responder", "E2"), AUT).via, "profunda")

    def test_no_hay_autoaprobacion_ni_aprobador_ajeno(self):
        self.assertEqual(decidir(s("mover_dinero", ap={"ana"}), AUT).resultado, "revisar")
        self.assertEqual(decidir(s("mover_dinero", ap={"intruso"}), AUT).resultado, "revisar")
        self.assertEqual(decidir(s("mover_dinero", ap={"beto"}), AUT).resultado, "permitir")

    def test_r4_exige_dos(self):
        self.assertEqual(decidir(s("borrar_datos", ap={"beto"}), AUT).resultado, "revisar")
        self.assertEqual(decidir(s("borrar_datos", ap={"beto", "caro"}), AUT).resultado, "permitir")

    def test_ninguna_combinacion_ejecuta_alto_impacto_sin_requisitos(self):
        gente = ["ana", "beto", "caro", "intruso"]
        for accion, riesgo in CATALOGO.items():
            for ev in EVIDENCIA:
                for n in range(len(gente) + 1):
                    for ap in itertools.combinations(gente, n):
                        decision = decidir(s(accion, ev, ap), AUT)
                        if decision.resultado == "permitir" and riesgo >= 3:
                            self.assertIn(ev, ("E0", "E1"))
                            self.assertGreaterEqual(len((set(ap) & AUT) - {"ana"}), riesgo - 2)

    def test_bitacora_detecta_alteracion_y_reescritura(self):
        b = Bitacora()
        for accion in ("responder", "publicar"):
            b.anotar(s(accion), decidir(s(accion), AUT))
        ancla = b.cabeza
        self.assertTrue(b.verificar(ancla))
        b.bloques[0][0]["accion"] = "borrar_datos"
        self.assertFalse(b.verificar())
        nueva = Bitacora()
        nueva.anotar(s("responder"), decidir(s("responder"), AUT))
        self.assertTrue(nueva.verificar())
        self.assertFalse(nueva.verificar(ancla))


if __name__ == "__main__":
    unittest.main()
