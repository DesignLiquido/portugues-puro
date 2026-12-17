import { ProgramaResolvidoInterface } from "../interfaces/programa-resolvido-interface";

/**
 * Gera um relatório diagnóstico estilo `.lst` (inspirado no `Compilador com debug.exe`)
 * a partir de um `ProgramaResolvidoInterface`.
 */
export class GeradorLst {
    /**
     * Formata as tabelas resolvidas, rotinas, externas e temporizadores em texto `.lst`.
     * @param programa Programa resolvido pelo pipeline.
     */
    gerar(programa: ProgramaResolvidoInterface): string {
        const linhas: string[] = [];

        linhas.push('TIPOS:');
        for (const tipo of programa.tipos.values()) {
            linhas.push(`| TIPO: ${tipo.nome}`);
            linhas.push(`  Plural: ${tipo.plural}`);
            linhas.push(`  Comprimento: ${tipo.comprimentoBytes} bytes`);
            if (tipo.tipoBase) linhas.push(`  Tipo base: ${tipo.tipoBase}`);
            if (tipo.apontaPara) linhas.push(`  Aponta para: ${tipo.apontaPara}`);
            if (tipo.razaoDeEscala) {
                linhas.push(`  Razão de escala: ${tipo.razaoDeEscala.numerador}/${tipo.razaoDeEscala.denominador}`);
            }
        }

        linhas.push('');
        linhas.push('VARIÁVEIS GLOBAIS:');
        for (const global of programa.globais.values()) {
            linhas.push(`| VARIÁVEL: ${global.nomeCompleto}`);
            linhas.push(`  Nome resumido: ${global.nomeResumido}`);
            linhas.push(`  Tipo: ${global.tipo.nome}`);
            if (global.valorInicial !== undefined) {
                linhas.push(`  Conteúdo: ${String(global.valorInicial)}`);
            }
        }

        linhas.push('');
        linhas.push('ROTINAS:');
        for (const entrada of programa.catalogoRotinas.listarEntradas()) {
            const principal = entrada.assinaturas[0]?.texto ?? entrada.rotinaId;
            linhas.push(`| ROTINA: ${entrada.rotinaId} — ${principal}`);
            linhas.push(`  | tipo: ${entrada.rotina.tipoRotina}`);
            linhas.push(`  | callback: ${entrada.rotina.ehCallback ? 'sim' : 'não'}`);
            if (entrada.empregos.length > 0) {
                linhas.push(`  | Employs utilizados: ${entrada.empregos.join(', ')}`);
            }
        }

        linhas.push('');
        linhas.push("DLL's:");
        for (const ext of programa.externas) {
            linhas.push(`| DLL: ${ext.biblioteca}`);
            linhas.push(`  | FUNÇÃO: ${ext.funcao} (aridade ${ext.aridade})`);
        }

        linhas.push('');
        linhas.push('TEMPORIZADORES:');
        let totalMs = 0;
        for (const temp of programa.temporizadores) {
            totalMs += temp.duracaoMs;
            linhas.push(`| TEMPORIZADOR: ${temp.fase}: ${temp.duracaoMs.toFixed(2)} milissegundos`);
        }
        linhas.push(`Tempo total: ${totalMs.toFixed(2)} milissegundos`);

        return linhas.join('\n');
    }
}
