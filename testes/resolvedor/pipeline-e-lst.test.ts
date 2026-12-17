import { PipelineResolucao } from "../../fontes/resolvedor/pipeline-resolucao";
import { GeradorLst } from "../../fontes/resolvedor/gerador-lst";

describe('PipelineResolucao e GeradorLst', () => {
    it('produz ProgramaResolvidoInterface e relatório .lst completo', () => {
        const codigo = [
            'Um pé são 12 números.',
            'O total é 2 pés.',
            '',
            'Rotina para que se mostre um número:',
            '  Escreva o número.',
            '',
            'Mostre o total.',
            'Processe "kernel32.dll" "MulDiv" com 2 e 3 e 1 retornando o total.'
        ];

        const pipeline = new PipelineResolucao();
        const programa = pipeline.executar(codigo);

        expect(programa.erros).toHaveLength(0);
        expect(programa.globais.get('total')?.valorInicial).toBe(24);
        expect(programa.externas).toHaveLength(1);
        expect(programa.temporizadores.length).toBeGreaterThanOrEqual(4);

        const lst = new GeradorLst().gerar(programa);
        expect(lst).toContain('TIPOS:');
        expect(lst).toContain('| TIPO: pé');
        expect(lst).toContain('VARIÁVEIS GLOBAIS:');
        expect(lst).toContain('| VARIÁVEL: total');
        expect(lst).toContain('ROTINAS:');
        expect(lst).toContain("DLL's:");
        expect(lst).toContain('| DLL: kernel32.dll');
        expect(lst).toContain('TEMPORIZADORES:');
        expect(lst).toContain('Tempo total:');
    });
    it('Junta todas as falhas de leitura em erros, sem lançar exceção', () => {
        const programa = new PipelineResolucao().executar([
            'Xyz abc.',
            'Rotina para que se mostre um número:',
            '  Escreva o número.',
            'Qwe rty.',
            'Mostre 1.',
        ]);

        expect(programa.erros).toHaveLength(2);
        expect(programa.erros[0]).toMatch(/Xyz/);
        expect(programa.erros[1]).toMatch(/Qwe/);
        expect(programa.catalogoRotinas.obterCabecalhosCandidatos(false, 'mostre')).toHaveLength(1);
    });
});
