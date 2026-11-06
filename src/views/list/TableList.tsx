import { getTableList } from '@/api/table-list';
import QueryForm from '@/components/QueryForm';
import TableCard from '@/components/TableCard';
import type { TableListItem, TableListQueryParams } from '@/types/table-list';
import { sizeTypeMap } from '@/types/types';
import { useRequest } from 'ahooks';
import type { TableColumnsType } from 'antd';
import { Alert, Flex, Space, Tag } from 'antd';
import type { TableRowSelection } from 'antd/es/table/interface';
import type { Dayjs } from 'dayjs';
import React, { useState } from 'react';
import { fields } from './fields';

interface SearchValues {
  name?: string;
  gender?: TableListItem['gender'];
  age?: [number, number];
  address?: string;
  createdAt?: Dayjs;
  createdAtRange?: [Dayjs | null, Dayjs | null];
}

const TableList: React.FC = () => {
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [query, setQuery] = useState<TableListQueryParams>({
    page: 1,
    pageSize: 10
  });
  const { data, loading, error, refresh } = useRequest(
    () => getTableList(query),
    {
      refreshDeps: [query],
      onSuccess: result => {
        const lastPage = Math.max(1, result.total_pages);
        if (query.page > lastPage) {
          setQuery(previous => ({ ...previous, page: lastPage }));
        }
      }
    }
  );

  const columns: TableColumnsType<TableListItem> = [
    { title: '姓名', key: 'name', dataIndex: 'name' },
    { title: '性别', key: 'gender', dataIndex: 'gender', ellipsis: true },
    { title: '年龄', key: 'age', dataIndex: 'age', ellipsis: true },
    { title: '创建日期', key: 'createAt', dataIndex: 'createAt' },
    { title: '地址', key: 'address', dataIndex: 'address' },
    {
      title: '标签',
      key: 'tags',
      dataIndex: 'tags',
      render: (_, { tags }) => (
        <Flex gap="small" align="center" wrap>
          {tags.map((tag, index) => {
            const color = index % 2 === 0 ? 'geekblue' : 'green';
            return (
              <Tag color={color} key={tag}>
                {tag.toUpperCase()}
              </Tag>
            );
          })}
        </Flex>
      )
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space size="middle">
          <a>Invite {record.key}</a>
          <a>Delete</a>
        </Space>
      )
    }
  ];

  const onSelectChange = (newSelectedRowKeys: React.Key[]) => {
    setSelectedRowKeys(newSelectedRowKeys);
  };

  const rowSelection: TableRowSelection<TableListItem> = {
    selectedRowKeys,
    onChange: onSelectChange
  };

  const handleQuery = (values: SearchValues) => {
    setSelectedRowKeys([]);
    setQuery({
      page: 1,
      pageSize: query.pageSize,
      name: values.name,
      gender: values.gender,
      age_min: values.age?.[0],
      age_max: values.age?.[1],
      address: values.address,
      created_at: values.createdAt?.format('YYYY-MM-DD'),
      created_from: values.createdAtRange?.[0]?.format('YYYY-MM-DD'),
      created_to: values.createdAtRange?.[1]?.format('YYYY-MM-DD')
    });
  };

  const handleReset = () => {
    setSelectedRowKeys([]);
    setQuery({ page: 1, pageSize: 10 });
  };

  return (
    <Flex gap="middle" vertical>
      <QueryForm<SearchValues>
        fields={fields}
        onQuery={handleQuery}
        onReset={handleReset}
        isFetching={loading}
      />
      {error && (
        <Alert
          type="error"
          showIcon
          title="获取列表失败，请点击刷新重试"
          description={error.message}
        />
      )}
      <TableCard<TableListItem>
        tableCardTitle="Table List"
        data={error ? [] : data?.items || []}
        columns={columns}
        size={sizeTypeMap.small}
        isFetching={loading}
        createHandle={() => {}}
        deleteHandle={() => {}}
        refreshHandle={refresh}
        extra={[<Tag color="green">Tag</Tag>]}
        tableProps={{
          rowSelection: rowSelection,
          scroll: {
            x: 'max-content'
          },
          pagination: {
            total: error ? 0 : data?.total || 0,
            showTotal: (total, range) => `${range[0]}-${range[1]}/${total}条`,
            current: query.page,
            pageSize: query.pageSize,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            onChange: (page, pageSize) => {
              setSelectedRowKeys([]);
              setQuery(previous => ({
                ...previous,
                page: pageSize === previous.pageSize ? page : 1,
                pageSize
              }));
            }
          }
        }}
      />
    </Flex>
  );
};

export default TableList;
