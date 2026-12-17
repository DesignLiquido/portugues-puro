import * as nucleo from "../fontes";
import * as interfaces from "../fontes/interfaces";

describe('Pontos de entrada do pacote', () => {
    it('Exportam as fases do núcleo, a pré-passagem e as ferramentas', () => {
        for (const nome of ['Lexador', 'AvaliadorSintatico', 'Interpretador', 'PipelineResolucao', 'GeradorLst',
            'ResolvedorPrePassagem', 'ValidadorControleFluxo', 'CatalogoRotinas', 'RegistroTipos', 'GerenciadorSlots',
            'Chamada', 'DefinicaoRotina', 'Estrutura', 'Global', 'Processe', 'Binario', 'Literal', 'Simbolo',
            'formatar', 'tiposDeSimbolos', 'palavrasReservadas']) {
            expect((nucleo as any)[nome]).toBeDefined();
        }
    });

    it('Executam um programa do código à saída', async () => {
        const saidas: string[] = [];
        const programa = new nucleo.PipelineResolucao().executar(['Escreva "olá".']);
        expect(programa.erros).toEqual([]);
        await new nucleo.Interpretador((saida: string) => saidas.push(saida)).interpretar(programa.declaracoes);
        expect(saidas).toEqual(['olá']);
    });

    it('O módulo de interfaces só tem tipos', () => {
        expect(Object.keys(interfaces)).toEqual([]);
    });
});
