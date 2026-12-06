import request from '@/api';
import { AxiosPromise } from 'axios';

export function useSubsApi() {
  return {
    getSubs: (): AxiosPromise<MyAxiosRes> => {
      return request({
        url: '/api/subs',
        method: 'get',
      });
    },
    getCollections: (): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/collections`,
        method: 'get',
      });
    },
    getOne: (type: string, name: string): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/${type}/${encodeURIComponent(name)}`,
        method: 'get',
      });
    },
    exportOne: (type: 'sub' | 'collection', name: string): AxiosPromise<Blob> => {
      return request({
        url: `/api/${type}/${encodeURIComponent(name)}`,
        method: 'get',
        params: { raw: 1 },
        responseType: 'blob',
      });
    },
    downloadOne: (name: string, params?: any): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/download/${encodeURIComponent(name)}`,
        params,
        method: 'get',
      });
    },
    getFlow: (name: string, signal?: AbortSignal): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/sub/flow/${encodeURIComponent(name)}`,
        method: 'get',
        signal,
      });
    },
    previewFlow: (data: Partial<Sub>): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/subs/flow-preview`,
        method: 'post',
        data,
      });
    },
    getUpdateStatus: (): AxiosPromise<MyAxiosRes> => {
      return request({
        url: '/api/subs/update-status',
        method: 'get',
      });
    },
    getManualStatus: (): AxiosPromise<MyAxiosRes> => {
      return request({
        url: '/api/subs/manual-status',
        method: 'get',
      });
    },
    // The source may answer slowly; do not give up before the backend does.
    updateManual: (name: string): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/sub/update/${encodeURIComponent(name)}`,
        method: 'post',
        timeout: 60000,
      });
    },
    // `/api/utils/node-info` also returns a share URI, but it sends the node's server to ip-api.com.
    produceNodeUri: (node: unknown): AxiosPromise<MyAxiosRes> => {
      return request({
        url: '/api/proxy/parse',
        method: 'post',
        data: { data: JSON.stringify({ proxies: [node] }), client: 'URI' },
      });
    },
    parseNodes: (data: string): AxiosPromise<MyAxiosRes> => {
      return request({
        url: '/api/proxy/parse',
        method: 'post',
        data: { data, client: 'JSON', type: 'internal' },
      });
    },
    getSpeedHistory: (type: string, name: string): AxiosPromise<MyAxiosRes> => {
      return request({
        url: '/api/speed',
        method: 'get',
        params: { type, name },
      });
    },
    // A batch can wait behind other batches on the backend.
    testSpeed: (
      type: string,
      name: string,
      nodes: unknown[],
    ): AxiosPromise<MyAxiosRes> => {
      return request({
        url: '/api/speed',
        method: 'post',
        data: { type, name, nodes },
        timeout: 120000,
      });
    },
    getSubInfo: (data: NodeInfo): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/utils/node-info`,
        method: 'post',
        data,
      });
    },
    createSub: (
      type: string,
      data: Sub | Collection,
    ): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/${type}`,
        method: 'post',
        data,
      });
    },
    editSub: (
      type: string,
      name: string,
      data: Sub | Collection
    ): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/${type}/${encodeURIComponent(name)}`,
        method: 'patch',
        data,
      });
    },
    deleteSub: (
      type: string,
      name: string,
    ): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/${type}/${encodeURIComponent(name)}`,
        method: 'delete',
      });
    },
    compareSub: (
      type: string,
      data: Sub | Collection | any
    ): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/preview/${type}`,
        method: 'post',
        data,
      });
    },
    sortSub: (
      type: string,
      data: Sub | Collection
    ): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/${type}`,
        method: 'put',
        data,
      });
    },
    newSortSub: (
      type: string,
      data: string[]
    ): AxiosPromise<MyAxiosRes> => {
      return request({
        url: `/api/sort/${type}`,
        method: 'post',
        data,
      });
    },
  };
}
