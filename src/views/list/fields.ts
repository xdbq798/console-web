import { FieldType } from '@/components/QueryForm';
import type { QueryFormField } from '@/components/QueryForm';

export const fields: QueryFormField[] = [
  {
    type: FieldType.input,
    filed: {
      placeholder: '请输入姓名',
      maxLength: 128,
      allowClear: true
    },
    formItem: {
      name: 'name',
      label: '姓名'
    }
  },
  {
    type: FieldType.select,
    filed: {
      placeholder: '请选择性别',
      allowClear: true,
      options: [
        { value: '男', label: '男' },
        { value: '女', label: '女' }
      ]
    },
    formItem: {
      name: 'gender',
      label: '性别'
    }
  },
  {
    type: FieldType.slider,
    filed: {
      range: true,
      marks: {
        0: '0',
        50: '50',
        100: '100'
      },
      min: 0,
      max: 100
    },
    formItem: {
      name: 'age',
      label: '年龄'
    }
  },
  {
    type: FieldType.select,
    filed: {
      placeholder: '请选择地址',
      allowClear: true,
      options: [
        { value: '中国', label: '中国' },
        { value: '美国', label: '美国' },
        { value: '韩国', label: '韩国' },
        { value: '日本', label: '日本' },
        { value: '德国', label: '德国' }
      ]
    },
    formItem: {
      name: 'address',
      label: '地址'
    }
  },
  {
    type: FieldType.date,
    filed: {
      placeholder: '选择注册日期'
    },
    formItem: {
      name: 'createdAt',
      label: '注册日期'
    }
  },

  {
    type: FieldType.dateRange,
    filed: {
      placeholder: ['开始日期', '结束日期'] // 修改为数组形式
    },
    formItem: {
      name: 'createdAtRange',
      label: '注册日期范围'
    }
  }
];
