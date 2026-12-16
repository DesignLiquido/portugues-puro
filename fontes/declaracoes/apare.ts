import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Construto } from "../construtos/construto";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Apara um texto no próprio texto, como as rotinas da biblioteca original:
 *
 * - Sem quantidade, remove os caracteres ignoráveis (espaços, caracteres de controle e o espaço rígido):
 *   "Elimine os resíduos na string." (das duas pontas),
 *   "Remova os caracteres ignoráveis no início desde a string.",
 *   "Remova algum caractere ignorável final desde a string."
 * - Com quantidade, remove esse número de caracteres de uma ponta:
 *   "Remova o primeiro caractere desde a string.", "Remova o último caractere desde a string.",
 *   "Remova os dois últimos caracteres desde a string.",
 *   "Remova os caracteres iniciais desde a string usando 3.", "Remova os caracteres finais desde a string usando 2."
 */
export class Apare extends Declaracao {
    alvo: ReferenciaContexto | AcessoPossessivo;
    lado: 'início' | 'final' | 'ambos';
    quantidade?: Construto;

    constructor(linha: number, alvo: ReferenciaContexto | AcessoPossessivo, lado: 'início' | 'final' | 'ambos', quantidade?: Construto) {
        super(linha);
        this.alvo = alvo;
        this.lado = lado;
        this.quantidade = quantidade;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoApare(this);
    }
}
