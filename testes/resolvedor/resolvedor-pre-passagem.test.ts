import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { ResolvedorPrePassagem } from "../../fontes/resolvedor/resolvedor-pre-passagem";

describe('ResolvedorPrePassagem', () => {
    let lexador: Lexador;
    let avaliador: AvaliadorSintatico;
    let resolvedor: ResolvedorPrePassagem;

    beforeEach(() => {
        lexador = new Lexador();
        avaliador = new AvaliadorSintatico();
        resolvedor = new ResolvedorPrePassagem();
    });

    it('calcula tamanho em bytes de estruturas e ponteiros', () => {
        const codigo = [
            'Um ponto é uma estrutura com um número X e um número Y.',
            'Um ponteiro de ponto é um ponteiro para um ponto.',
            'Um nó é uma estrutura com um valor numérico e um próximo nó (referência).'
        ];

        const { simbolos } = lexador.mapear(codigo);
        const declaracoes = avaliador.analisar(simbolos);
        const resultado = resolvedor.resolver(declaracoes);

        expect(resultado.erros).toHaveLength(0);
        expect(resultado.tipos.get('ponto')?.comprimentoBytes).toBe(8);
        expect(resultado.tipos.get('ponteiro de ponto')?.comprimentoBytes).toBe(4);
        expect(resultado.tipos.get('ponteiro de ponto')?.apontaPara).toBe('ponto');
        expect(resultado.tipos.get('nó')?.comprimentoBytes).toBe(8);
    });

    it('detecta ciclos em estruturas sem referência', () => {
        const codigo = [
            'Um cicloA é uma estrutura com um cicloB.',
            'Um cicloB é uma estrutura com um cicloA.'
        ];

        const { simbolos } = lexador.mapear(codigo);
        const declaracoes = avaliador.analisar(simbolos);
        const resultado = resolvedor.resolver(declaracoes);

        expect(resultado.erros.length).toBeGreaterThan(0);
        expect(resultado.erros.some(e => e.includes('recursiva'))).toBe(true);
    });

    it('resolve escalas numéricas e variáveis globais constantes', () => {
        const codigo = [
            'Um pé são 12 números.',
            'O total de passos é 3 pés.',
            'O servidor padrão é "localhost".'
        ];

        const { simbolos } = lexador.mapear(codigo);
        const declaracoes = avaliador.analisar(simbolos);
        const resultado = resolvedor.resolver(declaracoes);

        expect(resultado.erros).toHaveLength(0);
        expect(resultado.tipos.get('pé')?.razaoDeEscala).toEqual({ numerador: 12, denominador: 1 });
        expect(resultado.globais.get('total de passos')?.valorInicial).toBe(36);
        expect(resultado.globais.get('servidor padrão')?.valorInicial).toBe('localhost');
    });
});
