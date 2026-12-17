import { EntradaExternaInterface } from "./entrada-externa-interface";

export interface ResultadoValidacaoFluxo {
    erros: string[];
    externas: EntradaExternaInterface[];
}
