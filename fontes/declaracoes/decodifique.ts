import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Insere código de máquina x86 na rotina, como no original: "Decodifique $C7C001000000."
 *
 * O código não pode ser executado aqui. A declaração é lida para que a rotina que a contém
 * possa ser definida, mas executá-la é um erro.
 */
export class Decodifique extends Declaracao {
    codigo: string;

    constructor(linha: number, codigo: string) {
        super(linha);
        this.codigo = codigo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoDecodifique(this);
    }
}
