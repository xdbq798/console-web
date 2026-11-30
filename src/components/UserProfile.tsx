import { getUserByUserId } from '@/api/user';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Space,
  Spin,
  Tag
} from 'antd';
import dayjs from 'dayjs';
import { Link, useParams } from 'react-router-dom';

/** 根据路由中的用户 ID 展示详情，支持错误重试及返回用户列表。 */
const UserProfile = () => {
  const { id } = useParams();
  const userId = Number(id);
  const isValidId = Number.isSafeInteger(userId) && userId > 0;
  const { data, loading, error, refresh } = useRequest(
    () => getUserByUserId(userId),
    { ready: isValidId, refreshDeps: [userId] }
  );

  return (
    <Card title="用户详情" extra={<Link to="/admin/user">返回用户列表</Link>}>
      {!isValidId ? (
        <Alert type="error" showIcon title="无效的用户 ID" />
      ) : error ? (
        <Alert
          type="error"
          showIcon
          title="获取用户详情失败"
          description={error.message}
          action={<Button onClick={refresh}>重试</Button>}
        />
      ) : (
        <Spin spinning={loading}>
          {data ? (
            <Descriptions
              bordered
              column={{ xs: 1, sm: 2 }}
              items={[
                { key: 'id', label: '用户 ID', children: data.id },
                { key: 'name', label: '姓名', children: data.name },
                { key: 'email', label: '邮箱', children: data.email },
                {
                  key: 'dept_name',
                  label: '部门',
                  children: data.dept_name || '总部'
                },
                {
                  key: 'status',
                  label: '状态',
                  children: (
                    <Tag color={data.is_active ? 'success' : 'error'}>
                      {data.is_active ? '启用' : '禁用'}
                    </Tag>
                  )
                },
                {
                  key: 'description',
                  label: '描述',
                  span: 2,
                  children: data.description || '-'
                },
                {
                  key: 'roles',
                  label: '角色',
                  span: 2,
                  children: data.roles.length ? (
                    <Space wrap>
                      {data.roles.map(role => (
                        <Tag key={role.id}>
                          {role.display_name || role.name}
                        </Tag>
                      ))}
                    </Space>
                  ) : (
                    '-'
                  )
                },
                {
                  key: 'editable',
                  label: '可编辑',
                  children: data.is_editable ? '是' : '否'
                },
                {
                  key: 'deletable',
                  label: '可删除',
                  children: data.is_deletable ? '是' : '否'
                },
                {
                  key: 'created_at',
                  label: '创建时间',
                  children: dayjs(data.created_at).format('YYYY-MM-DD HH:mm:ss')
                },
                {
                  key: 'updated_at',
                  label: '更新时间',
                  children: dayjs(data.updated_at).format('YYYY-MM-DD HH:mm:ss')
                }
              ]}
            />
          ) : (
            <Empty
              description={loading ? '正在加载用户信息' : '暂无用户信息'}
            />
          )}
        </Spin>
      )}
    </Card>
  );
};

export default UserProfile;
