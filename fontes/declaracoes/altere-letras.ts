import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Converte as letras de um texto para maiúsculas ou minúsculas, no próprio texto,
 * como as rotinas da biblioteca original:
 *
 * - "Uppercase a string.", "Mude a string para maiúsculas.", "Coloque a string em letras maiúsculas."
 * - "Lowercase a string.", "Deixe a string em minúsculas."
 * - "Capitalize a string.", "Ponha a primeira letra da string em maiúsculas.": só a primeira letra,
 *   pulando espaços e caracteres de controle do início.
 */
export class AltereLetras extends Declaracao {
    alvo: ReferenciaContexto | AcessoPossessivo;
    caixa: 'maiúsculas' | 'minúsculas';
    apenasPrimeiraLetra: boolean;

    constructor(linha: number, alvo: ReferenciaContexto | AcessoPossessivo, caixa: 'maiúsculas' | 'minúsculas', apenasPrimeiraLetra: boolean) {
        super(linha);
        this.alvo = alvo;
        this.caixa = caixa;
        this.apenasPrimeiraLetra = apenasPrimeiraLetra;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoAltereLetras(this);
    }
}
