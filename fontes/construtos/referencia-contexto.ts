import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Simbolo } from "../simbolo";
import { Construto } from "./construto";

/**
 * Uma referência a um conceito do contexto, como "o número", "uma caixa de texto"
 * ou "uma string denominada nome".
 *
 * Nomes podem ter mais de uma palavra ("coordenada X", "caixa de texto").
 * O nome é normalizado em minúsculas, já que Português Puro não diferencia
 * maiúsculas de minúsculas.
 */
export class ReferenciaContexto extends Construto {
    /** O artigo ou pronome que introduz a referência ("o", "um", "este"...). */
    referenciaConceito: Simbolo | null;
    /** Os símbolos que compõem o nome do conceito. */
    simbolosNome: Simbolo[];
    /** O nome do conceito, em minúsculas. Ex.: "coordenada x". */
    nome: string;
    /** O tipo declarado com "denominado(a)". Ex.: "uma string denominada nome" -> "string". */
    tipoDeclarado?: string;

    constructor(linha: number, referenciaConceito: Simbolo | null, simbolosNome: Simbolo[], tipoDeclarado?: string) {
        super(linha);
        this.referenciaConceito = referenciaConceito;
        this.simbolosNome = simbolosNome;
        this.nome = simbolosNome.map(s => s.lexema).join(' ').toLowerCase();
        this.tipoDeclarado = tipoDeclarado;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoReferenciaContexto(this);
    }
}
