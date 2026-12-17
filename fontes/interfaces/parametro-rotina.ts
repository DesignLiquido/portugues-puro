export interface ParametroRotina {
    /** Nome do parâmetro, em minúsculas, usado no corpo: "segundo número". */
    nome: string;
    /** Tipo deduzido do nome, sem ordinais: "segundo número" -> "número" (resolvido pelo registro de tipos). */
    tipo: string;
}
